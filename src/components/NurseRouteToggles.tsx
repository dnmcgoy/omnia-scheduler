'use client'

import { useState, useEffect } from 'react'
import { Route, MapPin } from 'lucide-react'
import type { Nurse, Visit } from '@/types'

interface NurseRouteTogglesProps {
  nurses: Nurse[]
  visits: Visit[]
  date: string
  onRouteToggle: (nurseId: string, routeData: any) => void
}

// Predefined colors for nurse routes
const routeColors = [
  '#3B82F6', // Blue
  '#EF4444', // Red
  '#10B981', // Green
  '#F59E0B', // Yellow
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#84CC16', // Lime
  '#F97316', // Orange
  '#6366F1', // Indigo
]

export default function NurseRouteToggles({ nurses, visits, date, onRouteToggle }: NurseRouteTogglesProps) {
  const [activeRoutes, setActiveRoutes] = useState<Set<string>>(new Set())
  const [loadingRoutes, setLoadingRoutes] = useState<Set<string>>(new Set())
  const [routeData, setRouteData] = useState<Record<string, any>>({})

  // Get nurses with assigned visits for the current date
  const nursesWithVisits = nurses.filter(nurse => {
    const nurseVisits = visits.filter(visit => visit.assignedNurseId === nurse.id)
    return nurseVisits.length > 0
  })

  const toggleRoute = async (nurseId: string) => {
    if (activeRoutes.has(nurseId)) {
      // Turn off route
      const newActiveRoutes = new Set(activeRoutes)
      newActiveRoutes.delete(nurseId)
      setActiveRoutes(newActiveRoutes)
      onRouteToggle(nurseId, null)
    } else {
      // Turn on route
      setLoadingRoutes(prev => new Set(prev).add(nurseId))
      
      try {
        // Get nurse's visits for the current date
        const nurseVisits = visits.filter(visit => visit.assignedNurseId === nurseId)
        
        if (nurseVisits.length === 0) {
          alert('No visits assigned to this nurse for the selected date')
          return
        }

        // Call the route optimization API
        const response = await fetch('/api/scheduling/route-optimization', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nurseId,
            date: date
          })
        })

        if (response.ok) {
          const routeResult = await response.json()
          
          // Store the route data
          setRouteData(prev => ({
            ...prev,
            [nurseId]: routeResult
          }))
          
          // Add to active routes
          const newActiveRoutes = new Set(activeRoutes).add(nurseId)
          setActiveRoutes(newActiveRoutes)
          
          // Notify parent component
          onRouteToggle(nurseId, routeResult)
        } else {
          const error = await response.json()
          alert(`Error loading route: ${error.error || 'Unknown error'}`)
        }
      } catch (error) {
        console.error('Error loading route:', error)
        alert('Error loading route')
      } finally {
        setLoadingRoutes(prev => {
          const newSet = new Set(prev)
          newSet.delete(nurseId)
          return newSet
        })
      }
    }
  }

  if (nursesWithVisits.length === 0) {
    return null
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow mb-6">
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white flex items-center">
          <Route className="w-5 h-5 mr-2" />
          Nurse Routes
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
          Toggle individual nurse routes to see their optimized paths for {date}
        </p>
      </div>
      <div className="px-6 py-4">
        <div className="flex flex-wrap gap-3">
          {nursesWithVisits.map((nurse, index) => {
            const nurseVisits = visits.filter(visit => visit.assignedNurseId === nurse.id)
            const isActive = activeRoutes.has(nurse.id)
            const isLoading = loadingRoutes.has(nurse.id)
            const color = routeColors[index % routeColors.length]
            
            return (
              <button
                key={nurse.id}
                onClick={() => toggleRoute(nurse.id)}
                disabled={isLoading}
                className={`
                  inline-flex items-center px-4 py-2 rounded-lg border-2 transition-all duration-200
                  ${isActive 
                    ? 'border-white shadow-lg' 
                    : 'border-gray-200 hover:border-gray-300'
                  }
                  ${isLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                `}
                style={{
                  backgroundColor: isActive ? color : 'white',
                  color: isActive ? 'white' : '#374151'
                }}
              >
                <div 
                  className="w-3 h-3 rounded-full mr-2"
                  style={{ backgroundColor: isActive ? 'white' : color }}
                />
                <span className="font-medium">{nurse.name}</span>
                <span className="ml-2 text-sm opacity-75">
                  ({nurseVisits.length} visits, {(nurseVisits.reduce((total, visit) => total + visit.points, 0) / 2).toFixed(1)} pts)
                </span>
                {isLoading && (
                  <div className="ml-2 w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                )}
              </button>
            )
          })}
        </div>
        
        {activeRoutes.size > 0 && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">
              <MapPin className="w-4 h-4 inline mr-1" />
              Showing {activeRoutes.size} active route{activeRoutes.size !== 1 ? 's' : ''}. 
              Each route shows the optimized path from the SN's home location to all assigned visits and back.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
