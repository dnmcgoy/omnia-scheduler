import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const updateVisitSchema = z.object({
  patientName: z.string().min(1, 'Patient name is required'),
  patientAddress: z.string().min(1, 'Patient address is required'),
  patientLatitude: z.number(),
  patientLongitude: z.number(),
  visitDate: z.string().transform((str) => new Date(str)),
  visitTime: z.string().min(1, 'Visit time is required'),
  recommendedTime: z.string().optional(),
  isNewAdmit: z.boolean(),
  notes: z.string().optional(),
})

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    const validatedData = updateVisitSchema.parse(body)
    
    // Check if visit exists
    const existingVisit = await prisma.visit.findUnique({
      where: { id: params.id },
    })
    
    if (!existingVisit) {
      return NextResponse.json(
        { error: 'Visit not found' },
        { status: 404 }
      )
    }
    
    // Calculate points based on isNewAdmit
    const points = validatedData.isNewAdmit ? 4 : 1
    
    // Update the visit
    const updatedVisit = await prisma.visit.update({
      where: { id: params.id },
      data: {
        patientName: validatedData.patientName,
        patientAddress: validatedData.patientAddress,
        patientLatitude: validatedData.patientLatitude,
        patientLongitude: validatedData.patientLongitude,
        visitDate: validatedData.visitDate,
        visitTime: validatedData.visitTime,
        recommendedTime: validatedData.recommendedTime,
        isNewAdmit: validatedData.isNewAdmit,
        points: points,
        notes: validatedData.notes,
        updatedAt: new Date(),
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
  { params }: { params: { id: string } }
) {
  try {
    // Check if visit exists
    const existingVisit = await prisma.visit.findUnique({
      where: { id: params.id },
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
      where: { id: params.id },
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
