'use client'

import { useEffect, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import type { Visit } from '@/types'

interface VisitsMapProps {
  visits: Visit[]
  date: string
}

export default function VisitsMap({ visits, date }: VisitsMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<mapboxgl.Map | null>(null)
  const [mapLoaded, setMapLoaded] = useState(false)

  useEffect(() => {
    if (!mapContainer.current || visits.length === 0) return

    // Initialize map
    mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || ''
    
    if (!mapboxgl.accessToken) {
      console.warn('Mapbox access token not found')
      return
    }

    // Calculate center point from all visits
    const centerLat = visits.reduce((sum, visit) => sum + visit.patientLatitude, 0) / visits.length
    const centerLng = visits.reduce((sum, visit) => sum + visit.patientLongitude, 0) / visits.length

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
  }, [visits])

  useEffect(() => {
    if (mapLoaded && visits.length > 0) {
      addVisitsToMap()
    }
  }, [mapLoaded, visits])

  const addVisitsToMap = () => {
    if (!map.current || visits.length === 0) return

    // Clear existing markers
    const existingMarkers = document.querySelectorAll('.visit-marker')
    existingMarkers.forEach(marker => marker.remove())

    // Add markers for each visit
    visits.forEach((visit, index) => {
      // Create marker element
      const markerEl = document.createElement('div')
      markerEl.className = 'visit-marker'
      markerEl.style.width = '20px'
      markerEl.style.height = '20px'
      markerEl.style.borderRadius = '50%'
      markerEl.style.backgroundColor = visit.isNewAdmit ? '#dc2626' : '#3b82f6' // Red for new admits, blue for revisits
      markerEl.style.border = '2px solid white'
      markerEl.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)'
      markerEl.style.cursor = 'pointer'

      // Create popup content
      const popupContent = `
        <div style="padding: 8px; min-width: 200px;">
          <h3 style="margin: 0 0 8px 0; font-size: 14px; font-weight: bold;">${visit.patientName}</h3>
          <p style="margin: 0 0 4px 0; font-size: 12px; color: #666;">${visit.patientAddress}</p>
          <p style="margin: 0 0 4px 0; font-size: 12px;">
            <span style="font-weight: bold;">Time:</span> ${visit.visitTime}
          </p>
          <p style="margin: 0 0 4px 0; font-size: 12px;">
            <span style="font-weight: bold;">Points:</span> ${visit.points}
          </p>
          <p style="margin: 0; font-size: 12px;">
            <span style="font-weight: bold;">Type:</span> ${visit.isNewAdmit ? 'New Admit' : 'Revisit'}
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

    // Fit map to show all markers
    if (visits.length > 1) {
      const bounds = new mapboxgl.LngLatBounds()
      visits.forEach(visit => {
        bounds.extend([visit.patientLongitude, visit.patientLatitude])
      })
      map.current.fitBounds(bounds, { padding: 50 })
    }
  }

  if (visits.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Visits Map</h3>
        <div className="text-center text-gray-500 py-8">
          No visits scheduled for {date}
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="px-6 py-4 border-b border-gray-200">
        <h3 className="text-lg font-medium text-gray-900">Visits Map</h3>
        <p className="text-sm text-gray-600 mt-1">
          {visits.length} visits for {date} • 
          <span className="inline-flex items-center ml-2">
            <span className="w-3 h-3 rounded-full bg-red-500 mr-1"></span>
            New Admits ({visits.filter(v => v.isNewAdmit).length})
          </span>
          <span className="inline-flex items-center ml-2">
            <span className="w-3 h-3 rounded-full bg-blue-500 mr-1"></span>
            Revisits ({visits.filter(v => !v.isNewAdmit).length})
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
