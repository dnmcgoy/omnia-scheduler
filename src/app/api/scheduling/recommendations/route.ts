import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { NurseRecommendation, SchedulingConstraints } from '@/types'

const recommendationSchema = z.object({
  visitId: z.string(),
  date: z.string().transform((str) => new Date(str)),
})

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

// Get nurse points for a specific week
async function getNurseWeeklyPoints(nurseId: string, weekStart: Date, weekEnd: Date): Promise<number> {
  const points = await prisma.point.findMany({
    where: {
      nurseId,
      date: {
        gte: weekStart,
        lte: weekEnd,
      },
    },
  })
  
  return points.reduce((sum, point) => sum + point.points, 0)
}

// Get nurse points for a specific day
async function getNurseDailyPoints(nurseId: string, date: Date): Promise<number> {
  const points = await prisma.point.findMany({
    where: {
      nurseId,
      date: {
        gte: new Date(date.setHours(0, 0, 0, 0)),
        lt: new Date(date.setHours(23, 59, 59, 999)),
      },
    },
  })
  
  return points.reduce((sum, point) => sum + point.points, 0)
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { visitId, date } = recommendationSchema.parse(body)
    
    // Get the visit details
    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
    })
    
    if (!visit) {
      return NextResponse.json(
        { error: 'Visit not found' },
        { status: 404 }
      )
    }
    
    // Get all active nurses
    const nurses = await prisma.nurse.findMany({
      where: { isActive: true },
    })
    
    // Get week start and end dates
    const weekStart = new Date(date)
    weekStart.setDate(weekStart.getDate() - weekStart.getDay())
    weekStart.setHours(0, 0, 0, 0)
    
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekEnd.getDate() + 6)
    weekEnd.setHours(23, 59, 59, 999)
    
    const recommendations: NurseRecommendation[] = []
    
    for (const nurse of nurses) {
      // Check if nurse is available on the visit date
      const schedule = await prisma.schedule.findUnique({
        where: {
          nurseId_date: {
            nurseId: nurse.id,
            date: new Date(date),
          },
        },
      })
      
      if (!schedule || !schedule.isAvailable) {
        continue
      }
      
      // Calculate distance from nurse's home to visit location
      const distance = calculateDistance(
        nurse.homeLatitude,
        nurse.homeLongitude,
        visit.patientLatitude,
        visit.patientLongitude
      )
      
      // Get nurse's current points
      const weeklyPoints = await getNurseWeeklyPoints(nurse.id, weekStart, weekEnd)
      const dailyPoints = await getNurseDailyPoints(nurse.id, new Date(date))
      
      // Calculate score based on multiple factors
      let score = 100
      const reasons: string[] = []
      
      // Distance factor (closer is better)
      const distanceScore = Math.max(0, 100 - (distance * 10))
      score += distanceScore
      reasons.push(`Distance: ${distance.toFixed(1)} miles`)
      
      // Points balance factor
      const constraints: SchedulingConstraints = {
        maxDailyPoints: 16,
        minWeeklyPoints: 25,
        maxDailyPointsFullTime: 16,
        minWeeklyPointsFullTime: 50,
      }
      
      if (nurse.isFullTime) {
        // Full-time nurses should have at least 50 points per week
        if (weeklyPoints < constraints.minWeeklyPointsFullTime) {
          score += 50
          reasons.push(`Needs more weekly points (${weeklyPoints}/${constraints.minWeeklyPointsFullTime})`)
        }
        
        // Full-time nurses shouldn't exceed 16 points per day
        if (dailyPoints + visit.points > constraints.maxDailyPointsFullTime) {
          score -= 100
          reasons.push(`Would exceed daily limit (${dailyPoints + visit.points}/${constraints.maxDailyPointsFullTime})`)
        }
      } else {
        // Part-time nurses should have at least 25 points per week
        if (weeklyPoints < constraints.minWeeklyPoints) {
          score += 30
          reasons.push(`Needs more weekly points (${weeklyPoints}/${constraints.minWeeklyPoints})`)
        }
        
        // Part-time nurses shouldn't exceed 16 points per day
        if (dailyPoints + visit.points > constraints.maxDailyPoints) {
          score -= 100
          reasons.push(`Would exceed daily limit (${dailyPoints + visit.points}/${constraints.maxDailyPoints})`)
        }
      }
      
      // Availability factor
      if (schedule.startTime && schedule.endTime) {
        reasons.push(`Available: ${schedule.startTime} - ${schedule.endTime}`)
      }
      
      recommendations.push({
        nurseId: nurse.id,
        nurse,
        score: Math.max(0, score),
        reasons,
        estimatedDistance: distance,
        currentPoints: dailyPoints,
        weeklyPoints,
        dailyPoints,
      })
    }
    
    // Sort by score (highest first)
    recommendations.sort((a, b) => b.score - a.score)
    
    return NextResponse.json(recommendations)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    
    console.error('Error generating recommendations:', error)
    return NextResponse.json(
      { error: 'Failed to generate recommendations' },
      { status: 500 }
    )
  }
}
