import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const updateVisitSchema = z.object({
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

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const validatedData = updateVisitSchema.parse(body)
    
    // Check if visit exists
    const existingVisit = await prisma.visit.findUnique({
      where: { id },
    })
    
    if (!existingVisit) {
      return NextResponse.json(
        { error: 'Visit not found' },
        { status: 404 }
      )
    }
    
    // Calculate points based on visit type
    const pointsMap = {
      'new-admit': 4,
      'revisit': 1,
      'roc': 4,
      'recert': 3,
    }
    const points = pointsMap[validatedData.visitType]
    const isNewAdmit = validatedData.visitType === 'new-admit'
    
    // Update the visit
    const updatedVisit = await prisma.visit.update({
      where: { id },
      data: {
        patientId: validatedData.patientId,
        patientAddress: validatedData.patientAddress,
        patientLatitude: validatedData.patientLatitude,
        patientLongitude: validatedData.patientLongitude,
        visitDate: validatedData.visitDate,
        visitTime: validatedData.visitTime,
        recommendedTime: validatedData.recommendedTime,
        visitType: validatedData.visitType,
        isNewAdmit: isNewAdmit,
        points: points,
        notes: validatedData.notes,
        assignedNurseId: validatedData.assignedNurseId,
        updatedAt: new Date(),
      },
      include: {
        assignedNurse: true,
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
    
    console.error('Error updating visit:', error)
    return NextResponse.json(
      { error: 'Failed to update visit' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    // Check if visit exists
    const existingVisit = await prisma.visit.findUnique({
      where: { id },
    })
    
    if (!existingVisit) {
      return NextResponse.json(
        { error: 'Visit not found' },
        { status: 404 }
      )
    }
    
    // Check if visit is assigned to a nurse
    if (existingVisit.assignedNurseId) {
      return NextResponse.json(
        { error: 'Cannot delete visit that is assigned to a nurse. Please unassign the visit first.' },
        { status: 400 }
      )
    }
    
    // Delete the visit
    await prisma.visit.delete({
      where: { id },
    })
    
    return NextResponse.json({ message: 'Visit deleted successfully' })
  } catch (error) {
    console.error('Error deleting visit:', error)
    return NextResponse.json(
      { error: 'Failed to delete visit' },
      { status: 500 }
    )
  }
}
