'use client'

import { useEffect, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import type { Visit } from '@/types'

import type { Visit, Nurse } from '@/types'

interface VisitsMapProps {
  visits: Visit[]
  nurses: Nurse[]
  date: string
  nurseRoutes?: Record<string, any> // nurseId -> routeData
}

export default function VisitsMap({ visits, nurses, date, nurseRoutes = {} }: VisitsMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<mapboxgl.Map | null>(null)
  const [mapLoaded, setMapLoaded] = useState(false)

  useEffect(() => {
    if (!mapContainer.current || (visits.length === 0 && nurses.length === 0)) return

    // Initialize map
    mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || ''
    
    if (!mapboxgl.accessToken) {
      console.warn('Mapbox access token not found')
      return
    }

    // Calculate center point from all visits and nurse homes
    const allPoints = [
      ...visits.map(visit => ({ lat: visit.patientLatitude, lng: visit.patientLongitude })),
      ...nurses.map(nurse => ({ lat: nurse.homeLatitude, lng: nurse.homeLongitude }))
    ]
    const centerLat = allPoints.reduce((sum, point) => sum + point.lat, 0) / allPoints.length
    const centerLng = allPoints.reduce((sum, point) => sum + point.lng, 0) / allPoints.length

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [centerLng, centerLat],
      zoom: 10
    })

    map.current.on('load', () => {
      setMapLoaded(true)
      addVisitsToMap()
    })

    return () => {
      if (map.current) {
        map.current.remove()
      }
    }
  }, [visits, nurses])

  useEffect(() => {
    if (mapLoaded && (visits.length > 0 || nurses.length > 0)) {
      addVisitsToMap()
    }
  }, [mapLoaded, visits, nurses])

  useEffect(() => {
    if (mapLoaded) {
      updateNurseRoutes()
    }
  }, [mapLoaded, nurseRoutes])

  const addVisitsToMap = () => {
    if (!map.current || (visits.length === 0 && nurses.length === 0)) return

    // Clear existing markers
    const existingMarkers = document.querySelectorAll('.visit-marker, .nurse-marker')
    existingMarkers.forEach(marker => marker.remove())

    // Add markers for each visit
    visits.forEach((visit, index) => {
      // Create marker element
      const markerEl = document.createElement('div')
      markerEl.className = 'visit-marker'
      markerEl.style.width = '20px'
      markerEl.style.height = '20px'
      markerEl.style.borderRadius = '50%'
                   // Color coding based on visit type
             const colorMap = {
               'new-admit': '#dc2626', // Red
               'revisit': '#3b82f6',   // Blue
               'roc': '#f59e0b',       // Orange
               'recert': '#8b5cf6',    // Purple
             }
             markerEl.style.backgroundColor = colorMap[visit.visitType] || '#3b82f6'
      markerEl.style.border = '2px solid white'
      markerEl.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)'
      markerEl.style.cursor = 'pointer'

      // Create popup content
      const popupContent = `
        <div style="padding: 8px; min-width: 200px;">
          <h3 style="margin: 0 0 8px 0; font-size: 14px; font-weight: bold; color: #1f2937;">${visit.patientName}</h3>
          <p style="margin: 0 0 4px 0; font-size: 12px; color: #374151;">${visit.patientAddress}</p>
          <p style="margin: 0 0 4px 0; font-size: 12px; color: #374151;">
            <span style="font-weight: bold;">Time:</span> ${visit.visitTime}
          </p>
          <p style="margin: 0 0 4px 0; font-size: 12px; color: #374151;">
            <span style="font-weight: bold;">Points:</span> ${(visit.points / 2).toFixed(1)}
          </p>
                           <p style="margin: 0; font-size: 12px; color: #374151;">
                   <span style="font-weight: bold;">Type:</span> ${visit.visitType === 'new-admit' ? 'New Admit' : 
                     visit.visitType === 'roc' ? 'Resumption of Care' : 
                     visit.visitType === 'recert' ? 'Recertification' : 'Revisit'}
                 </p>
        </div>
      `

      // Create popup
      const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(popupContent)

      // Add marker to map
      new mapboxgl.Marker(markerEl)
        .setLngLat([visit.patientLongitude, visit.patientLatitude])
        .setPopup(popup)
        .addTo(map.current)
    })

    // Add markers for each nurse home
    nurses.forEach((nurse, index) => {
      // Create marker element
      const markerEl = document.createElement('div')
      markerEl.className = 'nurse-marker'
      markerEl.style.width = '24px'
      markerEl.style.height = '24px'
      markerEl.style.borderRadius = '50%'
      markerEl.style.backgroundColor = '#10B981' // Green color for nurse homes
      markerEl.style.border = '3px solid white'
      markerEl.style.boxShadow = '0 2px 6px rgba(0,0,0,0.4)'
      markerEl.style.cursor = 'pointer'

      // Create popup content
      const popupContent = `
        <div style="padding: 8px; min-width: 200px;">
                       <h3 style="margin: 0 0 8px 0; font-size: 14px; font-weight: bold; color: #1f2937;">🏠 ${nurse.name} - SN Home Location</h3>
          <p style="margin: 0 0 4px 0; font-size: 12px; color: #374151;">${nurse.homeAddress}</p>
          <p style="margin: 0 0 4px 0; font-size: 12px; color: #374151;">
            <span style="font-weight: bold;">Status:</span> ${nurse.isActive ? 'Active' : 'Inactive'}
          </p>
          <p style="margin: 0; font-size: 12px; color: #374151;">
            <span style="font-weight: bold;">Type:</span> ${nurse.isFullTime ? 'Full Time' : 'Part Time'}
          </p>
        </div>
      `

      // Create popup
      const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(popupContent)

      // Add marker to map
      new mapboxgl.Marker(markerEl)
        .setLngLat([nurse.homeLongitude, nurse.homeLatitude])
        .setPopup(popup)
        .addTo(map.current)
    })

    // Fit map to show all markers
    const bounds = new mapboxgl.LngLatBounds()
    
    // Add visit locations to bounds
    visits.forEach(visit => {
      bounds.extend([visit.patientLongitude, visit.patientLatitude])
    })
    
    // Add nurse home locations to bounds
    nurses.forEach(nurse => {
      bounds.extend([nurse.homeLongitude, nurse.homeLatitude])
    })
    
    if (bounds.isEmpty()) {
      // If no points, set default center
      map.current.setCenter([-115.1398, 36.1699]) // Las Vegas center
      map.current.setZoom(10)
    } else {
      map.current.fitBounds(bounds, { padding: 50 })
    }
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

  const updateNurseRoutes = () => {
    if (!map.current) return

    // Remove ALL possible route layers and sources (not just current ones)
    // This ensures routes are properly cleared when unselected
    const allNurseIds = nurses.map(nurse => nurse.id)
    const allRouteLayerIds = allNurseIds.map(nurseId => `route-${nurseId}`)
    const allRouteSourceIds = allNurseIds.map(nurseId => `route-source-${nurseId}`)
    
    allRouteLayerIds.forEach(layerId => {
      if (map.current?.getLayer(layerId)) {
        map.current.removeLayer(layerId)
      }
    })
    
    allRouteSourceIds.forEach(sourceId => {
      if (map.current?.getSource(sourceId)) {
        map.current.removeSource(sourceId)
      }
    })

    // Add new routes
    Object.entries(nurseRoutes).forEach(([nurseId, routeData]) => {
      if (!routeData || !routeData.routeGeometry) return

      // Find the nurse's index in the nurses array to maintain consistent color
      const nurseIndex = nurses.findIndex(nurse => nurse.id === nurseId)
      const color = routeColors[nurseIndex % routeColors.length]
      const sourceId = `route-source-${nurseId}`
      const layerId = `route-${nurseId}`

      // Add route source
      map.current?.addSource(sourceId, {
        type: 'geojson',
        data: routeData.routeGeometry
      })

      // Add route layer
      map.current?.addLayer({
        id: layerId,
        type: 'line',
        source: sourceId,
        layout: {
          'line-join': 'round',
          'line-cap': 'round'
        },
        paint: {
          'line-color': color,
          'line-width': 4,
          'line-opacity': 0.8
        }
      })
    })
  }

  if (visits.length === 0 && nurses.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Visits Map</h3>
        <div className="text-center text-gray-500 dark:text-gray-400 py-8">
          No visits scheduled for {date}
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white">Visits Map</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
          {visits.length} visits for {date} • 
          <span className="inline-flex items-center ml-2">
            <span className="w-3 h-3 rounded-full bg-red-500 mr-1"></span>
            New Admits ({visits.filter(v => v.visitType === 'new-admit').length})
          </span>
          <span className="inline-flex items-center ml-2">
            <span className="w-3 h-3 rounded-full bg-blue-500 mr-1"></span>
            Revisits ({visits.filter(v => v.visitType === 'revisit').length})
          </span>
          <span className="inline-flex items-center ml-2">
            <span className="w-3 h-3 rounded-full bg-orange-500 mr-1"></span>
            ROC ({visits.filter(v => v.visitType === 'roc').length})
          </span>
          <span className="inline-flex items-center ml-2">
            <span className="w-3 h-3 rounded-full bg-purple-500 mr-1"></span>
            Recert ({visits.filter(v => v.visitType === 'recert').length})
          </span>
                           <span className="inline-flex items-center ml-2">
                   <span className="w-3 h-3 rounded-full bg-green-500 mr-1"></span>
                   SN Home Locations ({nurses.length})
                 </span>
        </p>
      </div>
      <div 
        ref={mapContainer} 
        className="w-full h-96 rounded-b-lg"
        style={{ minHeight: '384px' }}
      />
    </div>
  )
}
