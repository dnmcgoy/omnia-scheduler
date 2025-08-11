import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { getUTCDayRange } from '@/lib/timezone'
import { MapboxService } from '@/lib/mapbox'

const bulkAssignSchema = z.object({
  date: z.string().transform((str) => new Date(str)),
})

interface AssignmentResult {
  visitId: string
  nurseId: string
  nurseName: string
  score: number
  distance: number
  reasons: string[]
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { date } = bulkAssignSchema.parse(body)
    
    // Convert local date to UTC day range using proper timezone conversion
    const { startOfDayUTC, endOfDayUTC, localDate } = getUTCDayRange(date)
    
    // Get all unassigned visits for the date using proper UTC range
    const unassignedVisits = await prisma.visit.findMany({
      where: {
        visitDate: {
          gte: startOfDayUTC,
          lt: endOfDayUTC,
        },
        assignedNurseId: null,
        status: {
          not: 'cancelled',
        },
      },
      orderBy: {
        visitTime: 'asc',
      },
    })
    
    console.log('Bulk assignment debug:', {
      localDate: localDate.toISOString(),
      startOfDayUTC: startOfDayUTC.toISOString(),
      endOfDayUTC: endOfDayUTC.toISOString(),
      unassignedVisitsCount: unassignedVisits.length,
      unassignedVisits: unassignedVisits.map(v => ({
        id: v.id,
        patientName: v.patientName,
        visitDate: v.visitDate,
        assignedNurseId: v.assignedNurseId,
        status: v.status
      }))
    })
    
    if (unassignedVisits.length === 0) {
      return NextResponse.json({
        message: 'No unassigned visits found for this date',
        assignments: [],
        errors: [],
        totalVisits: 0,
        assignedCount: 0,
        errorCount: 0,
      })
    }
    
    // Get all active nurses
    const activeNurses = await prisma.nurse.findMany({
      where: {
        isActive: true,
      },
      include: {
        schedules: {
          where: {
            date: {
              gte: startOfDayUTC,
              lt: endOfDayUTC,
            },
            isAvailable: true,
          },
        },
        visits: {
          where: {
            visitDate: {
              gte: startOfDayUTC,
              lt: endOfDayUTC,
            },
            status: {
              not: 'cancelled',
            },
          },
        },
      },
    })
    
    if (activeNurses.length === 0) {
      return NextResponse.json({
        error: 'No active nurses available for this date',
        assignments: [],
        errors: ['No active nurses available for this date'],
        totalVisits: unassignedVisits.length,
        assignedCount: 0,
        errorCount: 1,
      }, { status: 400 })
    }
    
    console.log('Bulk assignment nurses debug:', {
      activeNursesCount: activeNurses.length,
      activeNurses: activeNurses.map(n => ({
        id: n.id,
        name: n.name,
        isActive: n.isActive,
        schedulesCount: n.schedules.length,
        visitsCount: n.visits.length
      }))
    })
    
    const assignments: AssignmentResult[] = []
    const assignmentErrors: string[] = []
    
    // Process each unassigned visit
    for (const visit of unassignedVisits) {
      try {
        // Get recommendations for this visit
        const recommendations = await getNurseRecommendations(visit, activeNurses, date)
        
        if (recommendations.length === 0) {
          assignmentErrors.push(`No suitable nurse found for visit: ${visit.patientName}`)
          continue
        }
        
        // Find the best available nurse
        const bestNurse = findBestAvailableNurse(recommendations, activeNurses, date)
        
        if (!bestNurse) {
          assignmentErrors.push(`No available nurse for visit: ${visit.patientName}`)
          continue
        }
        
        // Assign the nurse to the visit
        await prisma.visit.update({
          where: { id: visit.id },
          data: {
            assignedNurseId: bestNurse.nurseId,
            updatedAt: new Date(),
          },
        })
        
        // Record points for the nurse
        await prisma.point.create({
          data: {
            nurseId: bestNurse.nurseId,
            visitId: visit.id,
            points: visit.points,
            date: visit.visitDate,
          },
        })
        
        // Update nurse's daily points
        const nurse = activeNurses.find(n => n.id === bestNurse.nurseId)
        if (nurse) {
          nurse.visits.push(visit)
        }
        
        assignments.push({
          visitId: visit.id,
          nurseId: bestNurse.nurseId,
          nurseName: bestNurse.nurseName,
          score: bestNurse.score,
          distance: bestNurse.estimatedDistance,
          reasons: bestNurse.reasons,
        })
        
      } catch (error) {
        console.error(`Error assigning visit ${visit.id}:`, error)
        assignmentErrors.push(`Error assigning visit: ${visit.patientName}`)
      }
    }
    
    return NextResponse.json({
      message: `Successfully assigned ${assignments.length} visits`,
      assignments,
      errors: assignmentErrors,
      totalVisits: unassignedVisits.length,
      assignedCount: assignments.length,
      errorCount: assignmentErrors.length,
    })
    
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    
    console.error('Error in bulk assignment:', error)
    return NextResponse.json(
      { error: 'Failed to perform bulk assignment' },
      { status: 500 }
    )
  }
}

async function getNurseRecommendations(visit: any, nurses: any[], date: Date) {
  const recommendations = []
  
  console.log(`Getting recommendations for visit: ${visit.patientName} on ${date.toDateString()}`)
  
  for (const nurse of nurses) {
    try {
      // Check if nurse is available on this date
      const isAvailable = nurse.schedules.some((schedule: any) => 
        schedule.date.toDateString() === date.toDateString() && schedule.isAvailable
      )
      
      console.log(`Nurse ${nurse.name} availability check:`, {
        nurseId: nurse.id,
        nurseName: nurse.name,
        schedulesCount: nurse.schedules.length,
        schedules: nurse.schedules.map((s: any) => ({
          date: s.date.toDateString(),
          isAvailable: s.isAvailable
        })),
        isAvailable,
        dateToCheck: date.toDateString()
      })
      
      if (!isAvailable) {
        console.log(`Nurse ${nurse.name} is not available on ${date.toDateString()}`)
        continue
      }
      
      // Calculate current points for the day
      const dailyPoints = nurse.visits.reduce((sum: number, v: any) => sum + v.points, 0)
      const weeklyPoints = await getWeeklyPoints(nurse.id, date)
      
      // Check constraints
      const maxDailyPoints = nurse.isFullTime ? 16 : 16
      const minWeeklyPoints = nurse.isFullTime ? 50 : 25
      
      console.log(`Nurse ${nurse.name} constraints:`, {
        dailyPoints,
        weeklyPoints,
        visitPoints: visit.points,
        maxDailyPoints,
        minWeeklyPoints,
        canTakeVisit: dailyPoints + visit.points <= maxDailyPoints
      })
      
      if (dailyPoints + visit.points > maxDailyPoints) {
        console.log(`Nurse ${nurse.name} cannot take visit - would exceed daily points limit`)
        continue
      }
      
      // Calculate route-based distance and time instead of just point-to-point distance
      const existingVisits = nurse.visits
      const allVisitsForRoute = [...existingVisits, visit]
      
      // Use Mapbox route optimization to get total route distance and time
      let totalRouteDistance = 0
      let totalRouteTime = 0
      
      try {
        const nurseLocation: [number, number] = [nurse.homeLongitude, nurse.homeLatitude]
        const visitLocations = allVisitsForRoute.map(v => ({
          id: v.id,
          coordinates: [v.patientLongitude, v.patientLatitude] as [number, number]
        }))
        
        const optimizedRoute = await MapboxService.optimizeRoute(nurseLocation, visitLocations)
        
        if (optimizedRoute) {
          totalRouteDistance = optimizedRoute.totalDistance / 1609.34 // Convert to miles
          totalRouteTime = optimizedRoute.totalDuration / 60 // Convert to minutes
        } else {
          // Fallback to simple distance calculation
          const distance = await calculateDistance(
            nurse.homeLatitude,
            nurse.homeLongitude,
            visit.patientLatitude,
            visit.patientLongitude
          )
          totalRouteDistance = distance
          totalRouteTime = distance * 3 // Rough estimate: 3 minutes per mile
        }
      } catch (error) {
        console.warn(`Error calculating route for nurse ${nurse.name}:`, error)
        // Fallback to simple distance calculation
        const distance = await calculateDistance(
          nurse.homeLatitude,
          nurse.homeLongitude,
          visit.patientLatitude,
          visit.patientLongitude
        )
        totalRouteDistance = distance
        totalRouteTime = distance * 3 // Rough estimate: 3 minutes per mile
      }
      
      // Calculate score based on route optimization
      const score = calculateScore(totalRouteDistance, dailyPoints, weeklyPoints, nurse.isFullTime, minWeeklyPoints)
      
      // Generate reasons
      const reasons = generateReasons(totalRouteDistance, dailyPoints, weeklyPoints, nurse.isFullTime, minWeeklyPoints)
      
      console.log(`Nurse ${nurse.name} recommendation:`, {
        score,
        totalRouteDistance: totalRouteDistance.toFixed(2),
        totalRouteTime: totalRouteTime.toFixed(0),
        reasons
      })
      
      recommendations.push({
        nurseId: nurse.id,
        nurseName: nurse.name,
        score,
        estimatedDistance: totalRouteDistance,
        estimatedTime: totalRouteTime,
        currentPoints: dailyPoints,
        weeklyPoints,
        reasons,
      })
      
    } catch (error) {
      console.error(`Error calculating recommendations for nurse ${nurse.id}:`, error)
    }
  }
  
  console.log(`Total recommendations for visit ${visit.patientName}:`, recommendations.length)
  return recommendations.sort((a, b) => b.score - a.score)
}

function findBestAvailableNurse(recommendations: any[], nurses: any[], date: Date) {
  for (const recommendation of recommendations) {
    const nurse = nurses.find(n => n.id === recommendation.nurseId)
    if (!nurse) continue
    
    // Check if nurse can take this assignment
    const dailyPoints = nurse.visits.reduce((sum: number, v: any) => sum + v.points, 0)
    const maxDailyPoints = nurse.isFullTime ? 16 : 16
    
    if (dailyPoints + 1 <= maxDailyPoints) { // Assuming 1 point for this visit
      return recommendation
    }
  }
  
  return null
}

async function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): Promise<number> {
  try {
    const route = await MapboxService.getRoute([lon1, lat1], [lon2, lat2])
    if (route) {
      return route.distance / 1609.34 // Convert meters to miles
    }
  } catch (error) {
    console.warn('Mapbox route calculation failed, using Haversine:', error)
  }
  
  // Fallback to Haversine formula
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

async function getWeeklyPoints(nurseId: string, date: Date): Promise<number> {
  const startOfWeek = new Date(date)
  startOfWeek.setDate(date.getDate() - date.getDay())
  startOfWeek.setHours(0, 0, 0, 0)
  
  const endOfWeek = new Date(startOfWeek)
  endOfWeek.setDate(startOfWeek.getDate() + 6)
  endOfWeek.setHours(23, 59, 59, 999)
  
  const points = await prisma.point.aggregate({
    where: {
      nurseId,
      date: {
        gte: startOfWeek,
        lte: endOfWeek,
      },
    },
    _sum: {
      points: true,
    },
  })
  
  return points._sum.points || 0
}

function calculateScore(distance: number, dailyPoints: number, weeklyPoints: number, isFullTime: boolean, minWeeklyPoints: number): number {
  let score = 100
  
  // Distance factor (closer is better) - with stronger penalties for long distances
  if (distance <= 5) score += 50
  else if (distance <= 10) score += 30
  else if (distance <= 15) score += 10
  else if (distance <= 20) score -= 10
  else if (distance <= 25) score -= 30
  else if (distance <= 30) score -= 50
  else score -= 100 // Heavy penalty for distances over 30 miles
  
  // Daily points factor (lower is better)
  if (dailyPoints <= 8) score += 30
  else if (dailyPoints <= 12) score += 10
  else if (dailyPoints >= 16) score -= 50 // Heavy penalty for at daily limit
  else score -= 20
  
  // Weekly points factor
  if (isFullTime) {
    if (weeklyPoints < minWeeklyPoints) score += 40 // Bonus for nurses below minimum
    else if (weeklyPoints <= minWeeklyPoints + 10) score += 20
  } else {
    if (weeklyPoints < minWeeklyPoints) score += 30
    else if (weeklyPoints <= minWeeklyPoints + 5) score += 15
  }
  
  return Math.max(0, score)
}

function generateReasons(distance: number, dailyPoints: number, weeklyPoints: number, isFullTime: boolean, minWeeklyPoints: number): string[] {
  const reasons = []
  
  if (distance <= 5) reasons.push('Very close to visit location')
  else if (distance <= 10) reasons.push('Reasonable distance to visit')
  else if (distance <= 15) reasons.push('Acceptable distance to visit')
  else if (distance <= 20) reasons.push('Moderate distance to visit')
  else if (distance <= 25) reasons.push('Long distance to visit')
  else if (distance <= 30) reasons.push('Very long distance to visit')
  else reasons.push('Extremely long distance to visit')
  
  if (dailyPoints <= 8) reasons.push('Low daily point load')
  else if (dailyPoints <= 12) reasons.push('Moderate daily point load')
  else if (dailyPoints >= 16) reasons.push('At daily point limit')
  else reasons.push('High daily point load')
  
  if (isFullTime && weeklyPoints < minWeeklyPoints) {
    reasons.push('Below weekly minimum points target')
  } else if (!isFullTime && weeklyPoints < minWeeklyPoints) {
    reasons.push('Below part-time weekly minimum')
  }
  
  if (reasons.length === 0) {
    reasons.push('Available and meets basic criteria')
  }
  
  return reasons
}
