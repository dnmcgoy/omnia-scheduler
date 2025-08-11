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
        // Get the actual visits that were optimized
        const optimizedVisitIds = optimizedRoute.visits.map(v => v.id)
        const optimizedVisits = visits.filter(v => optimizedVisitIds.includes(v.id))
        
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
          ...optimizedRoute.visits.map((visit, index) => {
            const visitData = optimizedVisits.find(v => v.id === visit.id)
            // Get the leg information for this visit (legs array has one entry per segment)
            const leg = optimizedRoute.legs?.[index] || { duration: 0, distance: 0 }
            return {
              visitId: visit.id,
              order: visit.order + 1, // +1 because home is first
              estimatedTime: Math.round(leg.duration / 60), // Convert to minutes
              distance: Math.round(leg.distance / 1609.34), // Convert meters to miles
              location: visitData?.patientAddress || 'Unknown',
              coordinates: visit.coordinates
            }
          }),
          // Last stop: Nurse's home (return) - get the actual distance/time from the last leg
          {
            visitId: 'home-end',
            order: optimizedRoute.visits.length + 2,
            estimatedTime: optimizedRoute.legs ? Math.round(optimizedRoute.legs[optimizedRoute.legs.length - 1].duration / 60) : 0,
            distance: optimizedRoute.legs ? Math.round(optimizedRoute.legs[optimizedRoute.legs.length - 1].distance / 1609.34) : 0,
            location: 'SN Home Location (Return)',
            coordinates: [nurse.homeLongitude, nurse.homeLatitude] as [number, number]
          }
        ]
        
        const result: RouteOptimization = {
          nurseId,
          date,
          visits: optimizedVisits as Visit[],
          optimizedRoute: completeRoute,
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
    
    // Get the visits that were actually optimized
    const optimizedVisitIds = optimizedRoute.map(r => r.visitId)
    const optimizedVisits = visits.filter(v => optimizedVisitIds.includes(v.id))
    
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
      nurseId,
      date,
      visits: optimizedVisits as Visit[],
      optimizedRoute: completeRoute,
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
