// Mapbox utility functions for geocoding and route optimization

const MAPBOX_ACCESS_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN

interface GeocodingResult {
  lat: number;
  lng: number;
  formatted_address: string;
}

interface RouteResult {
  distance: number; // in meters
  duration: number; // in seconds
  geometry: {
    coordinates: [number, number][];
  };
}

interface OptimizedRoute {
  visits: Array<{
    id: string;
    order: number;
    coordinates: [number, number];
    estimatedTime: number;
    distance: number;
  }>;
  totalDistance: number;
  totalDuration: number;
  legs?: Array<{
    duration: number;
    distance: number;
  }>;
  routeGeometry?: {
    type: 'Feature';
    geometry: {
      type: 'LineString';
      coordinates: [number, number][];
    };
    properties: {};
  };
}

export class MapboxService {
  private static baseUrl = 'https://api.mapbox.com'

  // Geocode an address to get coordinates
  static async geocodeAddress(address: string): Promise<GeocodingResult | null> {
    if (!MAPBOX_ACCESS_TOKEN) {
      console.warn('Mapbox access token not found')
      return null
    }

    try {
      const encodedAddress = encodeURIComponent(address)
      const url = `${this.baseUrl}/geocoding/v5/mapbox.places/${encodedAddress}.json?access_token=${MAPBOX_ACCESS_TOKEN}&country=US&bbox=-118.5,35.0,-114.0,37.0` // Las Vegas area bounding box

      const response = await fetch(url)
      const data = await response.json()

      if (data.features && data.features.length > 0) {
        const feature = data.features[0]
        return {
          lat: feature.center[1],
          lng: feature.center[0],
          formatted_address: feature.place_name
        }
      }

      return null
    } catch (error) {
      console.error('Error geocoding address:', error)
      return null
    }
  }

  // Get route between two points
  static async getRoute(
    start: [number, number],
    end: [number, number],
    profile: 'driving' | 'walking' | 'cycling' = 'driving'
  ): Promise<RouteResult | null> {
    if (!MAPBOX_ACCESS_TOKEN) {
      console.warn('Mapbox access token not found')
      return null
    }

    try {
      const coordinates = `${start[0]},${start[1]};${end[0]},${end[1]}`
      const url = `${this.baseUrl}/directions/v5/mapbox/${profile}/${coordinates}?access_token=${MAPBOX_ACCESS_TOKEN}&geometries=geojson&overview=full`

      const response = await fetch(url)
      const data = await response.json()

      if (data.routes && data.routes.length > 0) {
        const route = data.routes[0]
        return {
          distance: route.distance,
          duration: route.duration,
          geometry: route.geometry
        }
      }

      return null
    } catch (error) {
      console.error('Error getting route:', error)
      return null
    }
  }

  // Optimize route for multiple visits using Mapbox Optimization API
  static async optimizeRoute(
    startLocation: [number, number],
    visits: Array<{
      id: string;
      coordinates: [number, number];
    }>
  ): Promise<OptimizedRoute | null> {
    if (!MAPBOX_ACCESS_TOKEN) {
      console.warn('Mapbox access token not found')
      return null
    }

    if (visits.length === 0) {
      return {
        visits: [],
        totalDistance: 0,
        totalDuration: 0
      }
    }

    try {
      // Build coordinates string: start + visits
      const coordinates = [
        startLocation,
        ...visits.map(v => v.coordinates)
      ].map(coord => `${coord[0]},${coord[1]}`).join(';')

      const url = `${this.baseUrl}/optimized-trips/v1/mapbox/driving/${coordinates}?access_token=${MAPBOX_ACCESS_TOKEN}&source=first&destination=last&roundtrip=true`

      console.log('Number of coordinates in URL:', coordinates.split(';').length)
      console.log('Mapbox optimization URL:', url)

      const response = await fetch(url)
      const data = await response.json()

      console.log('Mapbox optimization response:', JSON.stringify(data, null, 2))

      if (data.trips && data.trips.length > 0 && data.waypoints) {
        const trip = data.trips[0]
        console.log('Trip structure:', JSON.stringify(trip, null, 2))
        const waypoints = data.waypoints
        console.log('Waypoints from response:', JSON.stringify(waypoints, null, 2))

        if (!waypoints || waypoints.length === 0) {
          console.warn('No waypoints returned from Mapbox optimization')
          console.log('Available response properties:', Object.keys(data))
          return null
        }

        // Map the optimized order back to our visits
        // The waypoints array includes start and end, so we need to filter out the start location
        // but keep all visit waypoints (the end waypoint is the same as start for roundtrip)
        const visitWaypoints = waypoints.filter((waypoint: any, index: number) => {
          // Skip the first waypoint (start location) but include all others
          return index > 0
        })
        
        console.log('Visit waypoints count:', visitWaypoints.length)
        console.log('Original visits count:', visits.length)
        
        const optimizedVisits = visitWaypoints.map((waypoint: any, index: number) => {
          // Find the visit by matching coordinates instead of relying on waypoint_index
          const visit = visits.find(v => 
            Math.abs(v.coordinates[0] - waypoint.location[0]) < 0.01 && 
            Math.abs(v.coordinates[1] - waypoint.location[1]) < 0.01
          )
          
          if (!visit) {
            console.warn(`Visit not found for waypoint at location [${waypoint.location[0]}, ${waypoint.location[1]}]`)
            return null
          }
          
          console.log(`Mapped waypoint ${index + 1} to visit: ${visit.id}`)
          
          return {
            id: visit.id,
            order: index + 1,
            coordinates: visit.coordinates,
            estimatedTime: waypoint.duration || 0,
            distance: waypoint.distance || 0
          }
        }).filter(Boolean) // Remove null entries
        
        console.log('Final optimized visits count:', optimizedVisits.length)

        console.log('Trip object:', JSON.stringify(trip, null, 2))
        
        // Try to get the actual route geometry using the Directions API
        let routeGeometry = undefined
        console.log('Optimized visits count:', optimizedVisits.length)
        console.log('First optimized visit structure:', JSON.stringify(optimizedVisits[0], null, 2))
        if (optimizedVisits.length > 0) {
          try {
            // Build waypoints for the optimized route - ensure proper format
            const waypoints = [
              startLocation,
              ...optimizedVisits.map((v: any) => v.coordinates),
              startLocation // Return to start
            ].filter(wp => wp && wp.length === 2) // Ensure valid coordinates
            console.log('Waypoints count:', waypoints.length)
            console.log('First waypoint:', waypoints[0])
            console.log('Last waypoint:', waypoints[waypoints.length - 1])
            console.log('All waypoints:', waypoints)
            
            // Get the full route geometry using Directions API
            const coordinatesString = waypoints.map(wp => `${wp[0]},${wp[1]}`).join(';')
            const directionsUrl = `${this.baseUrl}/directions/v5/mapbox/driving/${coordinatesString}?access_token=${MAPBOX_ACCESS_TOKEN}&geometries=geojson&overview=full`
            console.log('Coordinates string:', coordinatesString)
            console.log('Directions URL:', directionsUrl)
            
            const directionsResponse = await fetch(directionsUrl)
            if (!directionsResponse.ok) {
              console.error('Directions API error:', directionsResponse.status, directionsResponse.statusText)
              throw new Error(`Directions API failed: ${directionsResponse.status}`)
            }
            const directionsData = await directionsResponse.json()
            console.log('Directions response keys:', Object.keys(directionsData))
            if (directionsData.error) {
              console.error('Directions API error:', directionsData.error)
              throw new Error(`Directions API error: ${directionsData.error}`)
            }
            
            if (directionsData.routes && directionsData.routes.length > 0) {
              routeGeometry = {
                type: 'Feature' as const,
                geometry: directionsData.routes[0].geometry as {
                  type: 'LineString';
                  coordinates: [number, number][];
                },
                properties: {}
              }
            }
          } catch (error) {
            console.warn('Failed to get route geometry from Directions API:', error)
          }
        }
        
        // If we have fewer optimized visits than original visits, fall back to simple algorithm
        if (optimizedVisits.length < visits.length) {
          console.warn(`Mapbox optimization returned ${optimizedVisits.length} visits but expected ${visits.length}. Falling back to simple algorithm.`)
          return null
        }
        
        return {
          visits: optimizedVisits,
          totalDistance: trip.distance,
          totalDuration: trip.duration,
          legs: trip.legs,
          routeGeometry
        }
      }

      console.warn('No trips returned from Mapbox optimization')
      return null
    } catch (error) {
      console.error('Error optimizing route:', error)
      return null
    }
  }

  // Get traffic-aware route (requires Mapbox Directions API with traffic)
  static async getTrafficRoute(
    start: [number, number],
    end: [number, number]
  ): Promise<RouteResult | null> {
    if (!MAPBOX_ACCESS_TOKEN) {
      console.warn('Mapbox access token not found')
      return null
    }

    try {
      const coordinates = `${start[0]},${start[1]};${end[0]},${end[1]}`
      const url = `${this.baseUrl}/directions/v5/mapbox/driving-traffic/${coordinates}?access_token=${MAPBOX_ACCESS_TOKEN}&geometries=geojson&overview=full&annotations=duration,distance`

      const response = await fetch(url)
      const data = await response.json()

      if (data.routes && data.routes.length > 0) {
        const route = data.routes[0]
        return {
          distance: route.distance,
          duration: route.duration,
          geometry: route.geometry
        }
      }

      return null
    } catch (error) {
      console.error('Error getting traffic route:', error)
      return null
    }
  }

  // Format distance for display
  static formatDistance(meters: number): string {
    if (meters < 1000) {
      return `${Math.round(meters)}m`
    }
    return `${(meters / 1000).toFixed(1)}km`
  }

  // Format duration for display
  static formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`
    }
    return `${minutes}m`
  }
}
