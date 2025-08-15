import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { parseLocalTimeToUTC, getUTCDayRange } from '@/lib/timezone'

const visitSchema = z.object({
  patientId: z.string().min(1, 'Patient ID is required'),
  patientAddress: z.string().min(1, 'Patient address is required'),
  patientLatitude: z.number(),
  patientLongitude: z.number(),
  visitDate: z.string().transform((str) => new Date(str)),
  visitTime: z.string().min(1, 'Visit time is required'),
  recommendedTime: z.string().optional(),
  visitType: z.enum(['new-admit', 'revisit', 'roc', 'recert']),
  notes: z.string().optional(),
  assignedNurseId: z.string().optional(),
})

async function calculateOptimalTime(visitDate: Date, patientLatitude: number, patientLongitude: number) {
  // For now, return a default time of 10:00 AM
  // In a real implementation, this would consider nurse availability and existing routes
  return '10:00'
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const date = searchParams.get('date')
    
    const whereClause: Record<string, unknown> = {}
    
    if (date) {
      // Use timezone-aware date filtering
      const { startOfDayUTC, endOfDayUTC } = getUTCDayRange(date)
      
      whereClause.visitDate = {
        gte: startOfDayUTC,
        lt: endOfDayUTC,
      }
    }
    
    const visits = await prisma.visit.findMany({
      where: whereClause,
      include: {
        assignedNurse: true,
      },
      orderBy: {
        visitTime: 'asc',
      },
    })
    
    return NextResponse.json(visits)
  } catch (error) {
    console.error('Error fetching visits:', error)
    return NextResponse.json(
      { error: 'Failed to fetch visits' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = visitSchema.parse(body)
    
    // Determine the actual visit time
    let actualVisitTime = validatedData.visitTime
    
    if (validatedData.recommendedTime) {
      actualVisitTime = validatedData.recommendedTime
    }
    
    // Convert local date and time to UTC for storage
    const utcVisitDate = parseLocalTimeToUTC(
      actualVisitTime,
      validatedData.visitDate.toISOString().split('T')[0]
    )
    
    // Calculate points based on visit type
    const pointsMap = {
      'new-admit': 4,
      'revisit': 1,
      'roc': 4,
      'recert': 3,
    }
    const points = pointsMap[validatedData.visitType]
    
    // Set isNewAdmit based on visit type for backward compatibility
    const isNewAdmit = validatedData.visitType === 'new-admit'
    
    const visit = await prisma.visit.create({
      data: {
        patientId: validatedData.patientId,
        patientAddress: validatedData.patientAddress,
        patientLatitude: validatedData.patientLatitude,
        patientLongitude: validatedData.patientLongitude,
        visitDate: utcVisitDate, // Store in UTC
        visitTime: actualVisitTime,
        recommendedTime: validatedData.recommendedTime,
        visitType: validatedData.visitType,
        isNewAdmit: isNewAdmit,
        points: points,
        notes: validatedData.notes,
        assignedNurseId: validatedData.assignedNurseId,
      },
      include: {
        assignedNurse: true,
      },
    })
    
    return NextResponse.json(visit, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    
    console.error('Error creating visit:', error)
    return NextResponse.json(
      { error: 'Failed to create visit' },
      { status: 500 }
    )
  }
}
