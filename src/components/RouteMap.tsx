'use client'

import { useEffect, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import type { RouteOptimization, Visit } from '@/types'

interface RouteMapProps {
  routeData: RouteOptimization | null
  nurseHomeLocation: { lat: number; lng: number }
  nurseName: string
}

export default function RouteMap({ routeData, nurseHomeLocation, nurseName }: RouteMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<mapboxgl.Map | null>(null)
  const [mapLoaded, setMapLoaded] = useState(false)

  useEffect(() => {
    if (!mapContainer.current || !routeData) return

    // Initialize map
    mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || ''
    
    if (!mapboxgl.accessToken) {
      console.warn('Mapbox access token not found')
      return
    }

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [nurseHomeLocation.lng, nurseHomeLocation.lat],
      zoom: 10
    })

    map.current.on('load', () => {
      setMapLoaded(true)
      addRouteToMap()
    })

    return () => {
      if (map.current) {
        map.current.remove()
      }
    }
  }, [routeData, nurseHomeLocation])

  useEffect(() => {
    if (mapLoaded && routeData) {
      addRouteToMap()
    }
  }, [mapLoaded, routeData])

  const addRouteToMap = () => {
    if (!map.current || !routeData) return

    // Clear existing layers and sources
    if (map.current.getLayer('route')) map.current.removeLayer('route')
    if (map.current.getSource('route')) map.current.removeSource('route')
    if (map.current.getLayer('markers')) map.current.removeLayer('markers')
    if (map.current.getSource('markers')) map.current.removeSource('markers')

    // Use actual route geometry from Mapbox if available, otherwise fall back to straight lines
    let routeSource
    if (routeData.routeGeometry) {
      // Use the actual driving route from Mapbox
      routeSource = {
        type: 'geojson',
        data: routeData.routeGeometry
      }
    } else if (routeData.geometry) {
      // Use the new geometry format
      routeSource = {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: routeData.geometry
        }
      }
    } else {
      // Fallback to straight lines between points
      const coordinates: [number, number][] = []
      
      // Add nurse home location as starting point
      coordinates.push([nurseHomeLocation.lng, nurseHomeLocation.lat])

      // Add visit locations in optimized order
      routeData.optimizedRoute.forEach(routeItem => {
        const visit = routeData.visits.find(v => v.id === routeItem.visitId)
        if (visit) {
          coordinates.push([visit.patientLongitude, visit.patientLatitude])
        }
      })

      // Add nurse home location as ending point (return trip)
      coordinates.push([nurseHomeLocation.lng, nurseHomeLocation.lat])

      routeSource = {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: coordinates
          }
        }
      }
    }

    // Add route line
    if (routeSource) {
      map.current.addSource('route', routeSource)

      map.current.addLayer({
        id: 'route',
        type: 'line',
        source: 'route',
        layout: {
          'line-join': 'round',
          'line-cap': 'round'
        },
        paint: {
          'line-color': '#3b82f6',
          'line-width': 4,
          'line-opacity': 0.8
        }
      })

      // Add arrow markers for direction (only for straight line fallback)
      if (!routeData.routeGeometry && !routeData.geometry) {
        const coordinates: [number, number][] = []
        coordinates.push([nurseHomeLocation.lng, nurseHomeLocation.lat])
        routeData.optimizedRoute.forEach(routeItem => {
          const visit = routeData.visits.find(v => v.id === routeItem.visitId)
          if (visit) {
            coordinates.push([visit.patientLongitude, visit.patientLatitude])
          }
        })
        coordinates.push([nurseHomeLocation.lng, nurseHomeLocation.lat])

        coordinates.forEach((coord, index) => {
          if (index < coordinates.length - 1) {
            const nextCoord = coordinates[index + 1]
            const angle = Math.atan2(nextCoord[1] - coord[1], nextCoord[0] - coord[0]) * 180 / Math.PI
            
            // Create arrow element
            const el = document.createElement('div')
            el.className = 'route-arrow'
            el.style.width = '20px'
            el.style.height = '20px'
            el.style.backgroundImage = 'url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'%233b82f6\'%3e%3cpath d=\'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z\'/%3e%3c/svg%3e")'
            el.style.backgroundSize = 'contain'
            el.style.transform = `rotate(${angle}deg)`
            el.style.opacity = '0.7'

            new mapboxgl.Marker(el)
              .setLngLat(coord)
              .addTo(map.current!)
          }
        })
      }
    }

    // Add markers for all locations
    const markers = [
      {
        type: 'home',
        coordinates: [nurseHomeLocation.lng, nurseHomeLocation.lat],
        title: `${nurseName}'s SN Home Location`,
        color: '#10b981' // Green
      },
      ...routeData.optimizedRoute.map((routeItem, index) => {
        // Handle home start/end entries
        if (routeItem.visitId === 'home-start' || routeItem.visitId === 'home-end') {
          return {
            type: 'home',
            coordinates: routeItem.coordinates || [nurseHomeLocation.lng, nurseHomeLocation.lat],
            title: routeItem.location || `${nurseName}'s Home`,
            subtitle: routeItem.visitId === 'home-start' ? 'Start of day' : 'End of day',
            color: '#10b981' // Green
          }
        }
        
        // Handle regular visits
        const visit = routeData.visits.find(v => v.id === routeItem.visitId)
        if (!visit) {
          console.warn(`Visit not found for route item: ${routeItem.visitId}`)
          return null
        }
        
        return {
          type: 'visit',
          visitId: routeItem.visitId, // Add visitId for order calculation
          coordinates: routeItem.coordinates || [visit.patientLongitude, visit.patientLatitude],
                      title: `#${routeItem.order}: ${visit.patientId}`,
          subtitle: `${visit.visitTime} • ${visit.points} pts • ${routeItem.estimatedTime}min drive`,
          color: '#3b82f6' // Blue
        }
      }).filter(Boolean) // Remove null entries
    ]

    // Add markers
    markers.forEach((marker, index) => {
      const el = document.createElement('div')
      el.className = 'map-marker'
      el.style.width = marker.type === 'home' ? '24px' : '20px'
      el.style.height = marker.type === 'home' ? '24px' : '20px'
      el.style.borderRadius = '50%'
      el.style.backgroundColor = marker.color
      el.style.border = '2px solid white'
      el.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)'
      el.style.cursor = 'pointer'

      // Add number for visit markers
      if (marker.type === 'visit') {
        el.style.display = 'flex'
        el.style.alignItems = 'center'
        el.style.justifyContent = 'center'
        el.style.color = 'white'
        el.style.fontSize = '12px'
        el.style.fontWeight = 'bold'
        // Calculate visit order (start from 1 for first visit, excluding home entries)
        const visitOrder = routeData.optimizedRoute
          .filter(item => item.visitId !== 'home-start' && item.visitId !== 'home-end')
          .findIndex(item => item.visitId === marker.visitId) + 1
        el.textContent = visitOrder.toString()
      }

      const mapboxMarker = new mapboxgl.Marker(el)
        .setLngLat(marker.coordinates as [number, number])
        .addTo(map.current!)

      // Add popup
      const popup = new mapboxgl.Popup({ offset: 25 })
        .setHTML(`
          <div class="p-2">
            <div class="font-medium text-gray-900">${marker.title}</div>
            ${marker.subtitle ? `<div class="text-sm text-gray-600">${marker.subtitle}</div>` : ''}
          </div>
        `)

      mapboxMarker.setPopup(popup)
    })

    // Fit map to show all markers and route
    const bounds = new mapboxgl.LngLatBounds()
    
    // Add nurse home location
    bounds.extend([nurseHomeLocation.lng, nurseHomeLocation.lat])
    
    // Add all visit locations
    routeData.visits.forEach(visit => {
      bounds.extend([visit.patientLongitude, visit.patientLatitude])
    })
    
    // If we have route geometry, extend bounds to include route points
    if (routeData.routeGeometry && routeData.routeGeometry.geometry.coordinates.length > 0) {
      routeData.routeGeometry.geometry.coordinates.forEach(coord => {
        bounds.extend(coord as [number, number])
      })
    } else if (routeData.geometry && routeData.geometry.coordinates.length > 0) {
      routeData.geometry.coordinates.forEach(coord => {
        bounds.extend(coord as [number, number])
      })
    }
    
    map.current.fitBounds(bounds, { padding: 50 })
  }

  if (!process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN) {
    return (
      <div className="bg-gray-100 rounded-lg p-6 text-center">
        <div className="text-gray-600 mb-2">
          <p>Mapbox access token not configured</p>
          <p className="text-sm">Add NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN to your environment variables</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gray-100 rounded-lg p-4">
      <div className="mb-4">
        <h3 className="text-lg font-medium text-gray-900 mb-2">Interactive Route Map</h3>
        <p className="text-sm text-gray-600">
          Click on markers to see visit details. Green marker shows nurse's home location.
        </p>
      </div>
      <div 
        ref={mapContainer} 
        className="w-full h-96 rounded-lg overflow-hidden"
        style={{ minHeight: '384px' }}
      />
    </div>
  )
}
