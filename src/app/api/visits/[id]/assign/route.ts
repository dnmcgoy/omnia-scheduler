import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const assignSchema = z.object({
  nurseId: z.string().min(1, 'Nurse ID is required'),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: visitId } = await params
    const body = await request.json()
    const { nurseId } = assignSchema.parse(body)

    // Check if visit exists
    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
    })

    if (!visit) {
      return NextResponse.json(
        { error: 'Visit not found' },
        { status: 404 }
      )
    }

    // Check if nurse exists
    const nurse = await prisma.nurse.findUnique({
      where: { id: nurseId },
    })

    if (!nurse) {
      return NextResponse.json(
        { error: 'Nurse not found' },
        { status: 404 }
      )
    }

    // Update visit with assigned nurse
    const updatedVisit = await prisma.visit.update({
      where: { id: visitId },
      data: {
        assignedNurseId: nurseId,
      },
      include: {
        assignedNurse: true,
      },
    })

    // Create point record for the nurse
    await prisma.point.create({
      data: {
        nurseId,
        visitId,
        points: visit.points,
        date: visit.visitDate,
      },
    })

    return NextResponse.json(updatedVisit)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }

    console.error('Error assigning nurse to visit:', error)
    return NextResponse.json(
      { error: 'Failed to assign nurse to visit' },
      { status: 500 }
    )
  }
}
