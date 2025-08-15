import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { RouteOptimization, Visit } from '@/types'
import { MapboxService } from '@/lib/mapbox'
import { getUTCDayRange } from '@/lib/timezone'

const bulkRouteOptimizationSchema = z.object({
  date: z.string().transform((str) => new Date(str)),
})

// Simple distance calculation function
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3 // Earth's radius in meters
  const φ1 = lat1 * Math.PI / 180
  const φ2 = lat2 * Math.PI / 180
  const Δφ = (lat2 - lat1) * Math.PI / 180
  const Δλ = (lon2 - lon1) * Math.PI / 180

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) *
    Math.sin(Δλ / 2) * Math.sin(Δλ / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return R * c
}

// Simple nearest neighbor algorithm
function optimizeRouteSimple(
  startLat: number,
  startLon: number,
  visits: Array<{ id: string; patientLatitude: number; patientLongitude: number }>
): Array<{ visitId: string; order: number; estimatedTime: number; distance: number }> {
  if (visits.length === 0) return []

  const result: Array<{ visitId: string; order: number; estimatedTime: number; distance: number }> = []
  const unvisited = [...visits]
  let currentLat = startLat
  let currentLon = startLon

  while (unvisited.length > 0) {
    // Find nearest unvisited visit
    let nearestIndex = 0
    let nearestDistance = calculateDistance(currentLat, currentLon, unvisited[0].patientLatitude, unvisited[0].patientLongitude)

    for (let i = 1; i < unvisited.length; i++) {
      const distance = calculateDistance(currentLat, currentLon, unvisited[i].patientLatitude, unvisited[i].patientLongitude)
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearestIndex = i
      }
    }

    const nearest = unvisited[nearestIndex]
    result.push({
      visitId: nearest.id,
      order: result.length + 1,
      estimatedTime: Math.round(nearestDistance / 1609.34 * 2), // Rough estimate: 2 minutes per mile
      distance: Math.round(nearestDistance / 1609.34), // Convert to miles
    })

    currentLat = nearest.patientLatitude
    currentLon = nearest.patientLongitude
    unvisited.splice(nearestIndex, 1)
  }

  return result
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { date } = bulkRouteOptimizationSchema.parse(body)
    
    // Use timezone-aware date filtering
    const { startOfDayUTC, endOfDayUTC } = getUTCDayRange(date)
    
    // Get all nurses who are scheduled for this date
    const scheduledNurses = await prisma.nurse.findMany({
      where: { 
        isActive: true,
        schedules: {
          some: {
            date: {
              gte: startOfDayUTC,
              lt: endOfDayUTC,
            },
            isAvailable: true,
          }
        }
      },
      include: {
        schedules: {
          where: {
            date: {
              gte: startOfDayUTC,
              lt: endOfDayUTC,
            },
            isAvailable: true,
          }
        }
      },
      orderBy: { name: 'asc' },
    })
    
    // If no nurses are scheduled, get all active nurses as fallback
    const nurses = scheduledNurses.length > 0 ? scheduledNurses : await prisma.nurse.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    })
    
    if (nurses.length === 0) {
      return NextResponse.json(
        { error: 'No active nurses found' },
        { status: 404 }
      )
    }
    
    // Get all visits for the specified date
    const allVisits = await prisma.visit.findMany({
      where: {
        visitDate: {
          gte: startOfDayUTC,
          lt: endOfDayUTC,
        },
        status: {
          not: 'cancelled',
        },
      },
      orderBy: [
        { visitTime: 'asc' },
      ],
    })
    
    if (allVisits.length === 0) {
      return NextResponse.json({
        date,
        nurseRoutes: [],
        totalVisits: 0,
        totalDistance: 0,
        totalTime: 0,
      })
    }

    // Separate assigned and unassigned visits
    const assignedVisits = allVisits.filter(visit => visit.assignedNurseId)
    const unassignedVisits = allVisits.filter(visit => !visit.assignedNurseId)

    // Group assigned visits by nurse
    const nurseVisits: Record<string, Visit[]> = {}
    nurses.forEach(nurse => {
      nurseVisits[nurse.id] = assignedVisits.filter(visit => visit.assignedNurseId === nurse.id)
    })

    // Auto-assign unassigned visits to the best available nurse
    const autoAssignedVisits = await autoAssignVisits(unassignedVisits, nurses, nurseVisits)

    // Use the new multi-vehicle optimization v2
    try {
      console.log('Attempting multi-vehicle optimization v2...')
      const optimizationResult = await MapboxService.optimizeRoutesMultiVehicle(
        nurses,
        allVisits,
        date.toISOString().split('T')[0]
      )

      // Transform the results to match the expected format
      const nurseRoutes: RouteOptimization[] = Object.entries(optimizationResult.routes).map(([nurseId, route]) => {
        const nurse = nurses.find(n => n.id === nurseId)
        
        // Transform the complete route to the expected format
        const optimizedRoute = route.completeRoute.map((stop, index) => ({
          visitId: stop.type === 'visit' ? stop.visit?.id || 'unknown' : stop.type,
          order: index + 1,
          estimatedTime: Math.round(stop.estimatedTime / 60000), // Convert ms to minutes
          distance: Math.round(stop.distance / 1609.34), // Convert meters to miles
          location: stop.location,
          coordinates: stop.coordinates
        }))

        return {
          nurseId,
          date,
          visits: route.optimizedVisits as unknown as Visit[],
          optimizedRoute,
          totalDistance: Math.round(route.totalDistance / 1609.34), // Convert to miles
          totalTime: Math.round(route.totalDuration / 60), // Convert to minutes
          routeGeometry: route.geometry
        }
      })

      // Calculate totals
      const totalVisits = allVisits.length
      const totalDistance = nurseRoutes.reduce((sum, route) => sum + route.totalDistance, 0)
      const totalTime = nurseRoutes.reduce((sum, route) => sum + route.totalTime, 0)

      return NextResponse.json({
        date,
        nurseRoutes,
        totalVisits,
        totalDistance,
        totalTime,
        autoAssignedVisits: optimizationResult.autoAssignedCount,
      })
    } catch (error) {
      console.error('Multi-vehicle optimization v2 failed, falling back to individual optimization:', error)
      
      // Fallback to individual optimization
      const nurseRoutes: RouteOptimization[] = []
      
      for (const nurse of nurses) {
        const nurseVisitList = nurseVisits[nurse.id]
        if (nurseVisitList.length === 0) continue

        try {
          // Try to use Mapbox for route optimization
          const optimizedRoute = await MapboxService.optimizeRoute(nurse, nurseVisitList)
          
          // Create complete route including nurse's home as first and last stop
          const completeRoute = optimizedRoute.completeRoute.map((stop, index) => ({
            visitId: stop.type === 'visit' ? stop.visit?.id || 'unknown' : stop.type,
            order: index + 1,
            estimatedTime: Math.round(stop.estimatedTime / 60000), // Convert ms to minutes
            distance: Math.round(stop.distance / 1609.34), // Convert meters to miles
            location: stop.location,
            coordinates: stop.coordinates
          }))
          
          const result: RouteOptimization = {
            nurseId: nurse.id,
            date,
            visits: optimizedRoute.optimizedVisits as unknown as Visit[],
            optimizedRoute: completeRoute,
            totalDistance: Math.round(optimizedRoute.totalDistance / 1609.34), // Convert to miles
            totalTime: Math.round(optimizedRoute.totalDuration / 60), // Convert to minutes
            routeGeometry: optimizedRoute.geometry
          }
          
          nurseRoutes.push(result)
        } catch (error) {
          console.warn(`Mapbox optimization failed for nurse ${nurse.name}, falling back to simple algorithm:`, error)
          
          // Fallback to simple nearest neighbor algorithm
          const optimizedRoute = optimizeRouteSimple(
            nurse.homeLatitude,
            nurse.homeLongitude,
            nurseVisitList.map(v => ({
              id: v.id,
              patientLatitude: v.patientLatitude,
              patientLongitude: v.patientLongitude,
            }))
          )
          
          // Calculate total distance and time
          const totalDistance = optimizedRoute.reduce((sum, route) => sum + route.distance, 0)
          const totalTime = optimizedRoute.reduce((sum, route) => sum + route.estimatedTime, 0)
          
          // Get the visits that were actually optimized
          const optimizedVisitIds = optimizedRoute.map(r => r.visitId)
          const optimizedVisits = nurseVisitList.filter(v => optimizedVisitIds.includes(v.id))
          
          // Create complete route including nurse's home as first and last stop
          const completeRoute = [
            // First stop: Nurse's home
            {
              visitId: 'home-start',
              order: 1,
              estimatedTime: 0,
              distance: 0,
              location: 'SN Home Location',
              coordinates: [nurse.homeLongitude, nurse.homeLatitude] as [number, number]
            },
            // Visit stops
            ...optimizedRoute.map(route => {
              const visitData = optimizedVisits.find(v => v.id === route.visitId)
              return {
                visitId: route.visitId,
                order: route.order + 1, // +1 because home is first
                estimatedTime: route.estimatedTime,
                distance: route.distance,
                location: visitData?.patientAddress || 'Unknown',
                coordinates: [visitData?.patientLongitude || 0, visitData?.patientLatitude || 0] as [number, number]
              }
            }),
            // Last stop: Nurse's home (return) - calculate distance from last visit to home
            {
              visitId: 'home-end',
              order: optimizedRoute.length + 2,
              estimatedTime: 0, // Simple algorithm doesn't provide time estimates
              distance: Math.round(calculateDistance(
                optimizedVisits[optimizedVisits.length - 1]?.patientLatitude || 0,
                optimizedVisits[optimizedVisits.length - 1]?.patientLongitude || 0,
                nurse.homeLatitude,
                nurse.homeLongitude
              ) / 1609.34), // Convert to miles
              location: 'SN Home Location (Return)',
              coordinates: [nurse.homeLongitude, nurse.homeLatitude] as [number, number]
            }
          ]
          
          const result: RouteOptimization = {
            nurseId: nurse.id,
            date,
            visits: optimizedVisits as unknown as Visit[],
            optimizedRoute: completeRoute,
            totalDistance,
            totalTime,
          }
          
          nurseRoutes.push(result)
        }
      }

    // Calculate totals
    const totalVisits = allVisits.length
    const totalDistance = nurseRoutes.reduce((sum, route) => sum + route.totalDistance, 0)
    const totalTime = nurseRoutes.reduce((sum, route) => sum + route.totalTime, 0)

    return NextResponse.json({
      date,
      nurseRoutes,
      totalVisits,
      totalDistance,
      totalTime,
      autoAssignedVisits: autoAssignedVisits.length,
    });
  }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      );
    }
    
    console.error('Error in bulk route optimization:', error);
    return NextResponse.json(
      { error: 'Failed to optimize routes' },
      { status: 500 }
    );
  }
}

// Auto-assign unassigned visits to the best available nurse
async function autoAssignVisits(
  unassignedVisits: Visit[],
  nurses: Array<{ id: string; name: string; homeLatitude: number; homeLongitude: number }>,
  nurseVisits: Record<string, Visit[]>
): Promise<Visit[]> {
  const assignedVisits: Visit[] = []
  
  for (const visit of unassignedVisits) {
    // Find the best nurse for this visit
    let bestNurse = null
    let bestScore = -1
    
    for (const nurse of nurses) {
      // Calculate score based on:
      // 1. Distance from nurse's home to visit location
      // 2. Current nurse's workload (number of visits)
      // 3. Nurse's availability (could be enhanced with schedule checking)
      
      const distance = calculateDistance(
        nurse.homeLatitude,
        nurse.homeLongitude,
        visit.patientLatitude,
        visit.patientLongitude
      )
      
      const currentWorkload = nurseVisits[nurse.id]?.length || 0
      
      // Score: lower distance and lower workload = better score
      const distanceScore = 1000000 / (distance + 1) // Avoid division by zero
      const workloadScore = 1000 / (currentWorkload + 1) // Prefer nurses with fewer visits
      const score = distanceScore + workloadScore
      
      if (score > bestScore) {
        bestScore = score
        bestNurse = nurse
      }
    }
    
    if (bestNurse) {
      // Assign the visit to the best nurse
      const updatedVisit = await prisma.visit.update({
        where: { id: visit.id },
        data: { assignedNurseId: bestNurse.id },
        include: { assignedNurse: true },
      })
      
      // Update our local tracking
      if (!nurseVisits[bestNurse.id]) {
        nurseVisits[bestNurse.id] = []
      }
      nurseVisits[bestNurse.id].push(updatedVisit)
      assignedVisits.push(updatedVisit)
    }
  }
  
  return assignedVisits;
}
