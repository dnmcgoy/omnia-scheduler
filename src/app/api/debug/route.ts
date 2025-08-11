import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUTCDayRange } from '@/lib/timezone'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const date = searchParams.get('date')
    
    if (!date) {
      return NextResponse.json({ error: 'Date parameter is required' }, { status: 400 })
    }
    
    // Convert local date to UTC day range using proper timezone conversion
    const { startOfDayUTC, endOfDayUTC, localDate } = getUTCDayRange(date)
    
    // Get all nurses
    const nurses = await prisma.nurse.findMany({
      include: {
        schedules: {
          where: {
            date: {
              gte: startOfDayUTC,
              lt: endOfDayUTC,
            },
          },
        },
        visits: {
          where: {
            visitDate: {
              gte: startOfDayUTC,
              lt: endOfDayUTC,
            },
          },
        },
      },
    })
    
    // Get all visits for the date using proper UTC range
    const visits = await prisma.visit.findMany({
      where: {
        visitDate: {
          gte: startOfDayUTC,
          lt: endOfDayUTC,
        },
      },
      include: {
        assignedNurse: true,
      },
    })
    
    // Get ALL visits to debug timezone issues
    const allVisits = await prisma.visit.findMany({
      include: {
        assignedNurse: true,
      },
      orderBy: {
        visitDate: 'desc',
      },
      take: 10, // Limit to last 10 visits
    })
    
    return NextResponse.json({
      date: localDate.toISOString(),
      startOfDayUTC: startOfDayUTC.toISOString(),
      endOfDayUTC: endOfDayUTC.toISOString(),
      nurses: nurses.map(n => ({
        id: n.id,
        name: n.name,
        isActive: n.isActive,
        isFullTime: n.isFullTime,
        homeAddress: n.homeAddress,
        schedulesCount: n.schedules.length,
        visitsCount: n.visits.length,
        schedules: n.schedules.map(s => ({
          date: s.date.toISOString(),
          isAvailable: s.isAvailable,
        })),
        visits: n.visits.map(v => ({
          id: v.id,
          patientName: v.patientName,
          visitTime: v.visitTime,
          points: v.points,
        })),
      })),
      visits: visits.map(v => ({
        id: v.id,
        patientName: v.patientName,
        visitDate: v.visitDate.toISOString(),
        visitTime: v.visitTime,
        assignedNurseId: v.assignedNurseId,
        status: v.status,
        points: v.points,
        assignedNurseName: v.assignedNurse?.name || null,
      })),
      allVisits: allVisits.map(v => ({
        id: v.id,
        patientName: v.patientName,
        visitDate: v.visitDate.toISOString(),
        visitTime: v.visitTime,
        assignedNurseId: v.assignedNurseId,
        status: v.status,
        points: v.points,
        assignedNurseName: v.assignedNurse?.name || null,
      })),
      summary: {
        totalNurses: nurses.length,
        activeNurses: nurses.filter(n => n.isActive).length,
        totalVisits: visits.length,
        unassignedVisits: visits.filter(v => !v.assignedNurseId).length,
        assignedVisits: visits.filter(v => v.assignedNurseId).length,
        allVisitsCount: allVisits.length,
      },
    })
    
  } catch (error) {
    console.error('Debug API error:', error)
    return NextResponse.json(
      { error: 'Failed to get debug information' },
      { status: 500 }
    )
  }
}
