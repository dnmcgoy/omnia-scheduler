import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { getUTCDayRange } from '@/lib/timezone'

const createScheduleSchema = z.object({
  date: z.string().transform((str) => new Date(str)),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { date } = createScheduleSchema.parse(body)
    
    // Convert local date to UTC day range using proper timezone conversion
    const { startOfDayUTC, endOfDayUTC, localDate } = getUTCDayRange(date)
    
    // Get all active nurses
    const activeNurses = await prisma.nurse.findMany({
      where: {
        isActive: true,
      },
    })
    
    if (activeNurses.length === 0) {
      return NextResponse.json({
        error: 'No active nurses found',
      }, { status: 400 })
    }
    
    // Create schedules for all active nurses using UTC date
    const schedules = await Promise.all(
      activeNurses.map(nurse =>
        prisma.schedule.upsert({
          where: {
            nurseId_date: {
              nurseId: nurse.id,
              date: startOfDayUTC, // Use UTC date for storage
            },
          },
          update: {
            isAvailable: true,
            startTime: '08:00',
            endTime: '17:00',
          },
          create: {
            nurseId: nurse.id,
            date: startOfDayUTC, // Use UTC date for storage
            isAvailable: true,
            startTime: '08:00',
            endTime: '17:00',
          },
        })
      )
    )
    
    return NextResponse.json({
      message: `Created schedules for ${schedules.length} nurses`,
      schedules: schedules.map(s => ({
        id: s.id,
        nurseId: s.nurseId,
        date: s.date,
        isAvailable: s.isAvailable,
        startTime: s.startTime,
        endTime: s.endTime,
      })),
    })
    
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    
    console.error('Error creating schedules:', error)
    return NextResponse.json(
      { error: 'Failed to create schedules' },
      { status: 500 }
    )
  }
}
