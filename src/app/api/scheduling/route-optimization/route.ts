import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { RouteOptimization, Visit } from '@/types'
import { MapboxService } from '@/lib/mapbox'
import { getUTCDayRange } from '@/lib/timezone'

const routeOptimizationSchema = z.object({
  nurseId: z.string(),
  date: z.string().transform((str) => new Date(str)),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { nurseId, date } = routeOptimizationSchema.parse(body)
    
    // Get nurse details
    const nurse = await prisma.nurse.findUnique({
      where: { id: nurseId },
    })
    
    if (!nurse) {
      return NextResponse.json(
        { error: 'Nurse not found' },
        { status: 404 }
      )
    }
    
    // Use timezone-aware date filtering
    const { startOfDayUTC, endOfDayUTC } = getUTCDayRange(date)
    
    // Get all visits for the nurse on the specified date
    const visits = await prisma.visit.findMany({
      where: {
        assignedNurseId: nurseId,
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
    
    if (visits.length === 0) {
      return NextResponse.json({
        nurseId,
        date,
        visits: [],
        optimizedRoute: [],
        totalDistance: 0,
        totalTime: 0,
      })
    }

    // Try to use Mapbox for route optimization
    try {
      const nurseLocation: [number, number] = [nurse.homeLongitude, nurse.homeLatitude]
      const visitLocations = visits.map(v => ({
        id: v.id,
        coordinates: [v.patientLongitude, v.patientLatitude] as [number, number]
      }))

      console.log('Optimizing route for nurse:', nurse.name)
      console.log('Nurse home location:', nurseLocation)
      console.log('Visit locations:', visitLocations.length)

      const optimizedRoute = await MapboxService.optimizeRoute(nurseLocation, visitLocations)
      
      console.log('Mapbox optimization result:', optimizedRoute ? 'success' : 'failed')
      if (optimizedRoute) {
        console.log('Route geometry available:', !!optimizedRoute.routeGeometry)
        const result: RouteOptimization = {
          nurseId,
          date,
          visits: visits as Visit[],
          optimizedRoute: optimizedRoute.visits.map(visit => ({
            visitId: visit.id,
            order: visit.order,
            estimatedTime: Math.round(visit.estimatedTime / 60), // Convert to minutes
            distance: Math.round(visit.distance / 1609.34), // Convert meters to miles
          })),
          totalDistance: Math.round(optimizedRoute.totalDistance / 1609.34), // Convert to miles
          totalTime: Math.round(optimizedRoute.totalDuration / 60), // Convert to minutes
          routeGeometry: optimizedRoute.routeGeometry
        }
        
        return NextResponse.json(result)
      }
    } catch (error) {
      console.warn('Mapbox optimization failed, falling back to simple algorithm:', error)
      console.error('Error details:', error)
    }

    // Fallback to simple nearest neighbor algorithm
    const optimizedRoute = optimizeRouteSimple(
      nurse.homeLatitude,
      nurse.homeLongitude,
      visits.map(v => ({
        id: v.id,
        patientLatitude: v.patientLatitude,
        patientLongitude: v.patientLongitude,
      }))
    )
    
    // Calculate total distance and time
    const totalDistance = optimizedRoute.reduce((sum, route) => sum + route.distance, 0)
    const totalTime = optimizedRoute.reduce((sum, route) => sum + route.estimatedTime, 0)
    
    const result: RouteOptimization = {
      nurseId,
      date,
      visits: visits as Visit[],
      optimizedRoute,
      totalDistance,
      totalTime,
    }
    
    return NextResponse.json(result)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    
    console.error('Error optimizing route:', error)
    return NextResponse.json(
      { error: 'Failed to optimize route' },
      { status: 500 }
    )
  }
}

// Simple nearest neighbor algorithm for fallback
function optimizeRouteSimple(
  startLat: number,
  startLon: number,
  visits: Array<{ id: string; patientLatitude: number; patientLongitude: number }>
) {
  const route = []
  let currentLat = startLat
  let currentLon = startLon
  const unvisited = [...visits]
  
  while (unvisited.length > 0) {
    let nearestIndex = 0
    let nearestDistance = Infinity
    
    for (let i = 0; i < unvisited.length; i++) {
      const distance = calculateDistance(
        currentLat,
        currentLon,
        unvisited[i].patientLatitude,
        unvisited[i].patientLongitude
      )
      
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearestIndex = i
      }
    }
    
    const nextVisit = unvisited[nearestIndex]
    route.push({
      visitId: nextVisit.id,
      order: route.length + 1,
      estimatedTime: Math.ceil(nearestDistance * 3), // Rough estimate: 3 minutes per mile
      distance: nearestDistance,
    })
    
    currentLat = nextVisit.patientLatitude
    currentLon = nextVisit.patientLongitude
    unvisited.splice(nearestIndex, 1)
  }
  
  return route
}

// Calculate distance between two points using Haversine formula
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3959 // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
  return R * c
}
