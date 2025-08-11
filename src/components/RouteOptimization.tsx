'use client'

import { useState, useEffect } from 'react'
import { MapPin, Clock, Navigation, Car } from 'lucide-react'
import type { RouteOptimization, Nurse } from '@/types'
import RouteMap from './RouteMap'

interface RouteOptimizationProps {
  nurse: Nurse | null
  date: Date
  isOpen: boolean
  onClose: () => void
}

export default function RouteOptimization({
  nurse,
  date,
  isOpen,
  onClose,
}: RouteOptimizationProps) {
  const [routeData, setRouteData] = useState<RouteOptimization | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && nurse && date) {
      fetchRouteOptimization()
    }
  }, [isOpen, nurse, date])

  const fetchRouteOptimization = async () => {
    if (!nurse) return
    
    setLoading(true)
    try {
      const response = await fetch('/api/scheduling/route-optimization', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nurseId: nurse.id,
          date: date.toISOString().split('T')[0],
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setRouteData(data)
      } else {
        console.error('Failed to fetch route optimization')
      }
    } catch (error) {
      console.error('Error fetching route optimization:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }

  const formatDistance = (miles: number) => {
    return `${miles.toFixed(1)} miles`
  }

  if (!isOpen || !nurse) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-900">Route Optimization</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              ×
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-gray-600 mt-2">Calculating optimal route...</p>
            </div>
          ) : !routeData ? (
            <div className="text-center py-8">
              <p className="text-gray-600">No route data available.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Route Summary */}
              <div className="bg-blue-50 rounded-lg p-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">
                      {routeData.visits.length}
                    </div>
                    <div className="text-sm text-gray-600">Total Visits</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-orange-600">
                      {(routeData.visits.reduce((total, visit) => total + visit.points, 0) / 2).toFixed(1)}
                    </div>
                    <div className="text-sm text-gray-600">Total Points</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">
                      {formatDistance(routeData.totalDistance)}
                    </div>
                    <div className="text-sm text-gray-600">Total Distance</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-purple-600">
                      {formatTime(routeData.totalTime)}
                    </div>
                    <div className="text-sm text-gray-600">Total Time</div>
                  </div>
                </div>
              </div>

              {/* Interactive Map */}
              <RouteMap
                routeData={routeData}
                nurseHomeLocation={{ lat: nurse.homeLatitude, lng: nurse.homeLongitude }}
                nurseName={nurse.name}
              />

              {/* Optimized Route List */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Optimized Route Details</h3>
                <div className="space-y-3">
                  {routeData.optimizedRoute.map((routeItem, index) => {
                    // Handle home start/end entries
                    if (routeItem.visitId === 'home-start' || routeItem.visitId === 'home-end') {
                      return (
                        <div key={routeItem.visitId} className="flex items-center space-x-4 p-4 border border-gray-200 rounded-lg bg-green-50">
                          <div className="flex-shrink-0 w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center text-sm font-medium">
                            {routeItem.visitId === 'home-start' ? '🏠' : '🏠'}
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{routeItem.location}</h4>
                            <p className="text-sm text-gray-600">{nurse.homeAddress}</p>
                            <p className="text-sm text-gray-500">
                              {routeItem.visitId === 'home-start' ? 'Start of day' : 'End of day'}
                            </p>
                          </div>
                          <div className="text-right text-sm text-gray-600">
                            <div className="flex items-center space-x-1">
                              <Car className="w-4 h-4" />
                              <span>{formatDistance(routeItem.distance)}</span>
                            </div>
                            <div className="flex items-center space-x-1">
                              <Clock className="w-4 h-4" />
                              <span>{formatTime(routeItem.estimatedTime)}</span>
                            </div>
                          </div>
                        </div>
                      )
                    }
                    
                    // Handle regular visits
                    const visit = routeData.visits.find(v => v.id === routeItem.visitId)
                    if (!visit) return null

                    // Calculate display order (start from 1 for first visit)
                    const visitOrder = routeData.optimizedRoute
                      .filter(item => item.visitId !== 'home-start' && item.visitId !== 'home-end')
                      .findIndex(item => item.visitId === routeItem.visitId) + 1

                    return (
                      <div key={routeItem.visitId} className="flex items-center space-x-4 p-4 border border-gray-200 rounded-lg">
                        <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-medium">
                          {visitOrder}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900">{visit.patientName}</h4>
                          <p className="text-sm text-gray-600">{visit.patientAddress}</p>
                          <p className="text-sm text-gray-500">
                            {visit.visitTime} • {(visit.points / 2).toFixed(1)} points
                          </p>
                        </div>
                        <div className="text-right text-sm text-gray-600">
                          <div className="flex items-center space-x-1">
                            <Car className="w-4 h-4" />
                            <span>{formatDistance(routeItem.distance)}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <Clock className="w-4 h-4" />
                            <span>{formatTime(routeItem.estimatedTime)}</span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
