import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { getUTCDayRange } from '@/lib/timezone'

const weeklyScheduleSchema = z.object({
  weekStart: z.string(),
  schedule: z.array(z.object({
    date: z.string(),
    nurseIds: z.array(z.string())
  }))
})

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    
    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'startDate and endDate are required' },
        { status: 400 }
      )
    }
    
    // Use timezone-aware date filtering
    const { startOfDayUTC: startUTC, endOfDayUTC: endUTC } = getUTCDayRange(startDate)
    const { startOfDayUTC: endDateStartUTC, endOfDayUTC: endDateEndUTC } = getUTCDayRange(endDate)
    
    // Get all schedules for the date range
    const schedules = await prisma.schedule.findMany({
      where: {
        date: {
          gte: startUTC,
          lte: endDateEndUTC,
        },
        isAvailable: true,
      },
      include: {
        nurse: {
          select: {
            id: true,
            name: true,
          }
        }
      },
      orderBy: [
        { date: 'asc' },
        { nurse: { name: 'asc' } }
      ],
    })
    
    // Transform to the format expected by the frontend
    const scheduleData = schedules.map(schedule => ({
      date: schedule.date.toISOString().split('T')[0],
      nurseId: schedule.nurseId,
      nurseName: schedule.nurse.name,
    }))
    
    return NextResponse.json(scheduleData)
  } catch (error) {
    console.error('Error fetching weekly schedule:', error)
    return NextResponse.json(
      { error: 'Failed to fetch weekly schedule' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = weeklyScheduleSchema.parse(body)
    
    // Start a transaction to ensure data consistency
    const result = await prisma.$transaction(async (tx) => {
      const { weekStart, schedule } = validatedData
      
      // Get the date range for this week
      const startDate = new Date(weekStart)
      const endDate = new Date(weekStart)
      endDate.setDate(endDate.getDate() + 6) // 7 days total
      
      // Use timezone-aware date filtering
      const { startOfDayUTC: startUTC, endOfDayUTC: endUTC } = getUTCDayRange(weekStart)
      const { startOfDayUTC: endDateStartUTC, endOfDayUTC: endDateEndUTC } = getUTCDayRange(endDate.toISOString().split('T')[0])
      
      // Delete existing schedules for this week
      await tx.schedule.deleteMany({
        where: {
          date: {
            gte: startUTC,
            lte: endDateEndUTC,
          },
        },
      })
      
      // Create new schedules
      const schedulesToCreate = []
      
      for (const daySchedule of schedule) {
        // Use timezone-aware date conversion
        const { startOfDayUTC } = getUTCDayRange(daySchedule.date)
        
        for (const nurseId of daySchedule.nurseIds) {
          schedulesToCreate.push({
            nurseId,
            date: startOfDayUTC,
            isAvailable: true,
            startTime: '08:00',
            endTime: '17:00',
          })
        }
      }
      
      if (schedulesToCreate.length > 0) {
        await tx.schedule.createMany({
          data: schedulesToCreate,
        })
      }
      
      return {
        message: 'Weekly schedule saved successfully',
        schedulesCreated: schedulesToCreate.length,
        weekStart,
        weekEnd: endDate.toISOString().split('T')[0],
      }
    })
    
    return NextResponse.json(result)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    
    console.error('Error saving weekly schedule:', error)
    return NextResponse.json(
      { error: 'Failed to save weekly schedule' },
      { status: 500 }
    )
  }
}
