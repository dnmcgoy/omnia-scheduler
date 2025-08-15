import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUTCDayRange } from '@/lib/timezone'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const date = searchParams.get('date')
    
    if (!date) {
      return NextResponse.json(
        { error: 'Date parameter is required' },
        { status: 400 }
      )
    }
    
    // Use timezone-aware date filtering
    const { startOfDayUTC, endOfDayUTC } = getUTCDayRange(date)
    
    const schedules = await prisma.schedule.findMany({
      where: {
        date: {
          gte: startOfDayUTC,
          lt: endOfDayUTC,
        },
      },
      include: {
        nurse: {
          select: {
            id: true,
            name: true,
          }
        }
      },
      orderBy: {
        nurse: {
          name: 'asc'
        }
      },
    })
    
    return NextResponse.json(schedules)
  } catch (error) {
    console.error('Error fetching schedules:', error)
    return NextResponse.json(
      { error: 'Failed to fetch schedules' },
      { status: 500 }
    )
  }
}
