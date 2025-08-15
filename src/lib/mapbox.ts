import { Visit, Nurse, OptimizedRoute } from '@/types'

const MAPBOX_ACCESS_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN

export class MapboxService {
  // Geocoding API - unchanged
  static async geocodeAddress(address: string): Promise<[number, number]> {
    const encodedAddress = encodeURIComponent(address)
    const url = `https://api.mapbox.com/geocoding/v5/mapbox/places/${encodedAddress}.json?access_token=${MAPBOX_ACCESS_TOKEN}&country=US&bbox=-115.5,35.5,-114.5,36.5`
    
    try {
      const response = await fetch(url)
      const data = await response.json()
      
      if (data.features && data.features.length > 0) {
        const [lng, lat] = data.features[0].center
        return [lng, lat]
      }
      
      throw new Error('No coordinates found for address')
    } catch (error) {
      console.error('Error geocoding address:', error)
      throw error
    }
  }

  // Optimization API v2 - Multi-vehicle optimization
  static async optimizeRoutesMultiVehicle(
    nurses: Nurse[],
    visits: Visit[],
    date: string
  ): Promise<{
    routes: Record<string, OptimizedRoute>
    totalDistance: number
    totalDuration: number
    autoAssignedCount: number
  }> {
    try {
      // Filter to only scheduled nurses for this date
      const scheduledNurses = nurses.filter(nurse => {
        // For now, assume all active nurses are scheduled
        // This will be enhanced when we integrate with the schedule system
        return nurse.isActive
      })

      if (scheduledNurses.length === 0) {
        throw new Error('No scheduled nurses available for optimization')
      }

      // Prepare locations
      const locations = [
        // Nurse home locations
        ...scheduledNurses.map(nurse => ({
          name: `nurse-${nurse.id}`,
          coordinates: [nurse.homeLongitude, nurse.homeLatitude] as [number, number]
        })),
        // Visit locations
        ...visits.map(visit => ({
          name: `visit-${visit.id}`,
          coordinates: [visit.patientLongitude, visit.patientLatitude] as [number, number]
        }))
      ]

      // Prepare vehicles (nurses)
      const vehicles = scheduledNurses.map(nurse => ({
        name: `nurse-${nurse.id}`,
        start_location: `nurse-${nurse.id}`,
        end_location: `nurse-${nurse.id}`,
        shift_start: `${date}T08:00:00Z`,
        shift_end: `${date}T17:00:00Z`,
        capacity: {
          visits: 12, // Maximum visits per day
          points: 30  // Maximum points per day
        },
        skills: ['new-admit', 'revisit', 'roc', 'recert'] // All nurses can handle all visit types
      }))

      // Prepare services (visits)
      const services = visits.map(visit => ({
        name: `visit-${visit.id}`,
        location: `visit-${visit.id}`,
        duration: 1800, // 30 minutes per visit
        size: {
          points: visit.points
        },
        requirements: [visit.visitType] // Visit type requirement
      }))

      // Create the optimization request
      const optimizationRequest = {
        version: 1,
        locations,
        vehicles,
        services,
        options: {
          objectives: ['min-schedule-completion-time'] // Minimize the longest nurse schedule
        }
      }

      console.log('Optimization v2 request:', JSON.stringify(optimizationRequest, null, 2))

      // Submit the optimization problem
      const submitResponse = await fetch(
        `https://api.mapbox.com/optimized-trips/v2?access_token=${MAPBOX_ACCESS_TOKEN}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(optimizationRequest)
        }
      )

      if (!submitResponse.ok) {
        const errorText = await submitResponse.text()
        console.error('Optimization v2 submit error:', errorText)
        throw new Error(`Failed to submit optimization: ${submitResponse.status}`)
      }

      const submitResult = await submitResponse.json()
      const jobId = submitResult.id

      console.log('Optimization v2 job submitted:', jobId)

      // Poll for results
      let attempts = 0
      const maxAttempts = 30 // 30 seconds max wait
      
      while (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000)) // Wait 1 second
        
        const statusResponse = await fetch(
          `https://api.mapbox.com/optimized-trips/v2/${jobId}?access_token=${MAPBOX_ACCESS_TOKEN}`
        )

        if (statusResponse.status === 200) {
          const solution = await statusResponse.json()
          console.log('Optimization v2 solution received:', solution)
          
          return this.processOptimizationV2Solution(solution, nurses, visits, date)
        } else if (statusResponse.status === 202) {
          console.log(`Optimization v2 still processing... (attempt ${attempts + 1})`)
          attempts++
        } else {
          const errorText = await statusResponse.text()
          console.error('Optimization v2 status check error:', errorText)
          throw new Error(`Failed to check optimization status: ${statusResponse.status}`)
        }
      }

      throw new Error('Optimization v2 timed out')
    } catch (error) {
      console.error('Optimization v2 error:', error)
      // Fallback to individual nurse optimization
      return this.fallbackToIndividualOptimization(nurses, visits, date)
    }
  }

  private static processOptimizationV2Solution(
    solution: any,
    nurses: Nurse[],
    visits: Visit[],
    date: string
  ): {
    routes: Record<string, OptimizedRoute>
    totalDistance: number
    totalDuration: number
    autoAssignedCount: number
  } {
    const routes: Record<string, OptimizedRoute> = {}
    let totalDistance = 0
    let totalDuration = 0
    let autoAssignedCount = 0

    // Process each route in the solution
    solution.routes.forEach((route: any) => {
      const nurseId = route.vehicle.replace('nurse-', '')
      const nurse = nurses.find(n => n.id === nurseId)
      
      if (!nurse) {
        console.warn(`Nurse not found for route: ${nurseId}`)
        return
      }

      // Extract service stops (excluding start/end)
      const serviceStops = route.stops.filter((stop: any) => 
        stop.type === 'service' && stop.services
      )

      // Map service stops to visits
      const optimizedVisits: Visit[] = []
      serviceStops.forEach((stop: any, index: number) => {
        const visitId = stop.services[0].replace('visit-', '')
        const visit = visits.find(v => v.id === visitId)
        
        if (visit) {
          // Update visit with nurse assignment
          visit.assignedNurseId = nurseId
          optimizedVisits.push(visit)
          autoAssignedCount++
        }
      })

      // Get route geometry from Directions API
      const waypoints = [
        [nurse.homeLongitude, nurse.homeLatitude],
        ...optimizedVisits.map(v => [v.patientLongitude, v.patientLatitude]),
        [nurse.homeLongitude, nurse.homeLatitude]
      ]

      const coordinatesString = waypoints.map(wp => wp.join(',')).join(';')
      const directionsUrl = `https://api.mapbox.com/directions/v5/mapbox/driving/${coordinatesString}?access_token=${MAPBOX_ACCESS_TOKEN}&geometries=geojson&overview=full`

      // For now, we'll use the route data from the optimization solution
      // In a full implementation, you'd fetch the detailed route geometry
      const routeData: OptimizedRoute = {
        nurseId,
        nurseName: nurse.name,
        optimizedVisits: optimizedVisits as unknown as Visit[],
        totalDistance: route.stops[route.stops.length - 1]?.odometer || 0,
        totalDuration: route.stops[route.stops.length - 1]?.eta ? 
          new Date(route.stops[route.stops.length - 1].eta).getTime() - 
          new Date(route.stops[0].eta).getTime() : 0,
        geometry: null, // Would be fetched from Directions API
        completeRoute: [
          {
            type: 'home-start',
            location: nurse.homeAddress,
            coordinates: [nurse.homeLongitude, nurse.homeLatitude],
            estimatedTime: 0,
            distance: 0
          },
          ...optimizedVisits.map((visit, index) => ({
            type: 'visit' as const,
            visit,
            location: visit.patientAddress,
            coordinates: [visit.patientLongitude, visit.patientLatitude] as [number, number],
            estimatedTime: serviceStops[index]?.eta ? 
              new Date(serviceStops[index].eta).getTime() : 0,
            distance: serviceStops[index]?.odometer || 0
          })),
          {
            type: 'home-end',
            location: nurse.homeAddress,
            coordinates: [nurse.homeLongitude, nurse.homeLatitude],
            estimatedTime: route.stops[route.stops.length - 1]?.eta ? 
              new Date(route.stops[route.stops.length - 1].eta).getTime() : 0,
            distance: route.stops[route.stops.length - 1]?.odometer || 0
          }
        ],
        legs: serviceStops.map((stop: any, index: number) => ({
          duration: index === 0 ? 
            new Date(stop.eta).getTime() - new Date(route.stops[0].eta).getTime() :
            new Date(stop.eta).getTime() - new Date(serviceStops[index - 1].eta).getTime(),
          distance: stop.odometer - (index === 0 ? 0 : serviceStops[index - 1].odometer)
        }))
      }

      routes[nurseId] = routeData
      totalDistance += routeData.totalDistance
      totalDuration += routeData.totalDuration
    })

    return {
      routes,
      totalDistance,
      totalDuration,
      autoAssignedCount
    }
  }

  private static async fallbackToIndividualOptimization(
    nurses: Nurse[],
    visits: Visit[],
    date: string
  ): Promise<{
    routes: Record<string, OptimizedRoute>
    totalDistance: number
    totalDuration: number
    autoAssignedCount: number
  }> {
    console.log('Falling back to individual nurse optimization')
    
    const routes: Record<string, OptimizedRoute> = {}
    let totalDistance = 0
    let totalDuration = 0
    let autoAssignedCount = 0

    // Use existing individual optimization for each nurse
    for (const nurse of nurses) {
      if (!nurse.isActive) continue

      const nurseVisits = visits.filter(v => v.assignedNurseId === nurse.id)
      if (nurseVisits.length === 0) continue

      try {
        const route = await this.optimizeRoute(nurse, nurseVisits)
        routes[nurse.id] = route
        totalDistance += route.totalDistance
        totalDuration += route.totalDuration
      } catch (error) {
        console.error(`Failed to optimize route for nurse ${nurse.name}:`, error)
      }
    }

    return {
      routes,
      totalDistance,
      totalDuration,
      autoAssignedCount
    }
  }

  // Updated single-nurse optimization to use v2 API
  static async optimizeRoute(nurse: Nurse, visits: Visit[]): Promise<OptimizedRoute> {
    if (visits.length === 0) {
      return {
        nurseId: nurse.id,
        nurseName: nurse.name,
        optimizedVisits: [],
        totalDistance: 0,
        totalDuration: 0,
        geometry: null,
        completeRoute: [
          {
            type: 'home-start',
            location: nurse.homeAddress,
            coordinates: [nurse.homeLongitude, nurse.homeLatitude],
            estimatedTime: 0,
            distance: 0
          },
          {
            type: 'home-end',
            location: nurse.homeAddress,
            coordinates: [nurse.homeLongitude, nurse.homeLatitude],
            estimatedTime: 0,
            distance: 0
          }
        ],
        legs: []
      }
    }

    try {
      console.log(`Optimizing route for nurse: ${nurse.name}`)
      console.log(`Nurse home location: [ ${nurse.homeLongitude}, ${nurse.homeLatitude} ]`)
      console.log(`Visit locations: ${visits.length}`)

      // Use v2 API for single nurse optimization
      const locations = [
        {
          name: `nurse-${nurse.id}`,
          coordinates: [nurse.homeLongitude, nurse.homeLatitude] as [number, number]
        },
        ...visits.map(visit => ({
          name: `visit-${visit.id}`,
          coordinates: [visit.patientLongitude, visit.patientLatitude] as [number, number]
        }))
      ]

      const vehicles = [{
        name: `nurse-${nurse.id}`,
        start_location: `nurse-${nurse.id}`,
        end_location: `nurse-${nurse.id}`,
        shift_start: `${new Date().toISOString().split('T')[0]}T08:00:00Z`,
        shift_end: `${new Date().toISOString().split('T')[0]}T17:00:00Z`,
        capacity: { visits: 12, points: 30 },
        skills: ['new-admit', 'revisit', 'roc', 'recert']
      }]

      const services = visits.map(visit => ({
        name: `visit-${visit.id}`,
        location: `visit-${visit.id}`,
        duration: 1800, // 30 minutes per visit
        size: { points: visit.points },
        requirements: [visit.visitType]
      }))

      const optimizationRequest = {
        version: 1,
        locations,
        vehicles,
        services,
        options: { objectives: ['min-schedule-completion-time'] }
      }

      console.log('Submitting v2 optimization request...')
      const submitResponse = await fetch(
        `https://api.mapbox.com/optimized-trips/v2?access_token=${MAPBOX_ACCESS_TOKEN}`,
        { 
          method: 'POST', 
          headers: { 'Content-Type': 'application/json' }, 
          body: JSON.stringify(optimizationRequest) 
        }
      )

      if (!submitResponse.ok) {
        const errorText = await submitResponse.text()
        throw new Error(`Failed to submit optimization: ${submitResponse.status} - ${errorText}`)
      }

      const submitResult = await submitResponse.json()
      const jobId = submitResult.id

      console.log(`Optimization job submitted with ID: ${jobId}`)

      // Poll for completion
      let attempts = 0
      const maxAttempts = 30
      while (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000))
        
        const statusResponse = await fetch(
          `https://api.mapbox.com/optimized-trips/v2/${jobId}?access_token=${MAPBOX_ACCESS_TOKEN}`
        )

        if (statusResponse.status === 200) {
          const solution = await statusResponse.json()
          console.log('v2 optimization completed successfully')
          
          // Process the v2 solution
          return this.processOptimizationV2Solution(solution, [nurse], visits, new Date().toISOString().split('T')[0]).routes[nurse.id]
        } else if (statusResponse.status === 202) {
          attempts++
          console.log(`Optimization still processing... attempt ${attempts}/${maxAttempts}`)
        } else {
          const errorText = await statusResponse.text()
          throw new Error(`Failed to check optimization status: ${statusResponse.status} - ${errorText}`)
        }
      }

      throw new Error('Optimization v2 timed out')
    } catch (error) {
      console.error('v2 optimization failed, falling back to v1:', error)
      
      // Fallback to v1 API
      return this.optimizeRouteV1(nurse, visits)
    }
  }

  // Fallback to v1 API for single nurse
  private static async optimizeRouteV1(nurse: Nurse, visits: Visit[]): Promise<OptimizedRoute> {
    try {
      // Build coordinates string for optimization
      const coordinates = [
        [nurse.homeLongitude, nurse.homeLatitude],
        ...visits.map(visit => [visit.patientLongitude, visit.patientLatitude]),
        [nurse.homeLongitude, nurse.homeLatitude]
      ]

      const coordinatesString = coordinates.map(coord => coord.join(',')).join(';')
      const optimizationUrl = `https://api.mapbox.com/optimized-trips/v1/mapbox/driving/${coordinatesString}?access_token=${MAPBOX_ACCESS_TOKEN}&source=first&destination=last&roundtrip=true`

      console.log(`Falling back to v1 API for nurse: ${nurse.name}`)
      console.log(`Number of coordinates in URL: ${coordinates.length}`)
      console.log(`Mapbox optimization URL: ${optimizationUrl}`)

      const response = await fetch(optimizationUrl)
      const data = await response.json()

      console.log('Mapbox v1 optimization response:', JSON.stringify(data, null, 2))

      if (data.code !== 'Ok') {
        throw new Error(`Mapbox optimization failed: ${data.code}`)
      }

      const trip = data.trips[0]
      console.log('Trip structure:', JSON.stringify(trip, null, 2))

      // Extract waypoints from the response
      const waypoints = data.waypoints
      console.log('Waypoints from response:', JSON.stringify(waypoints, null, 2))

      // Map waypoints to visits (skip the first and last which are home)
      const visitWaypoints = waypoints.filter((wp: any, index: number) => index > 0 && index < waypoints.length - 1)
      console.log('Visit waypoints count:', visitWaypoints.length)
      console.log('Original visits count:', visits.length)

      // Create optimized visits array
      const optimizedVisits: Visit[] = []
      const visitMap = new Map(visits.map(visit => [
        `${visit.patientLongitude},${visit.patientLatitude}`,
        visit
      ]))

      visitWaypoints.forEach((waypoint: any, index: number) => {
        const coordKey = `${waypoint.location[0]},${waypoint.location[1]}`
        const visit = visitMap.get(coordKey)
        
        if (visit) {
          console.log(`Mapped waypoint ${index + 1} to visit: ${visit.id}`)
          optimizedVisits.push(visit)
        } else {
          console.warn(`No visit found for waypoint ${index + 1}: ${coordKey}`)
        }
      })

      console.log('Final optimized visits count:', optimizedVisits.length)

      // Get route geometry from Directions API
      const allWaypoints = [
        [nurse.homeLongitude, nurse.homeLatitude],
        ...optimizedVisits.map(v => [v.patientLongitude, v.patientLatitude]),
        [nurse.homeLongitude, nurse.homeLatitude]
      ]

      console.log('Waypoints count:', allWaypoints.length)
      console.log('First waypoint:', allWaypoints[0])
      console.log('Last waypoint:', allWaypoints[allWaypoints.length - 1])
      console.log('All waypoints:', allWaypoints)

      const coordinatesStringForDirections = allWaypoints.map(wp => wp.join(',')).join(';')
      const directionsUrl = `https://api.mapbox.com/directions/v5/mapbox/driving/${coordinatesStringForDirections}?access_token=${MAPBOX_ACCESS_TOKEN}&geometries=geojson&overview=full`
      
      console.log('Coordinates string:', coordinatesStringForDirections)
      console.log('Directions URL:', directionsUrl)

      const directionsResponse = await fetch(directionsUrl)
      const directionsData = await directionsResponse.json()

      console.log('Directions response keys:', Object.keys(directionsData))

      let geometry = null
      if (directionsData.routes && directionsData.routes.length > 0) {
        geometry = directionsData.routes[0].geometry
        console.log('Mapbox optimization result: success')
        console.log('Route geometry available:', !!geometry)
      } else {
        console.log('Mapbox optimization result: no geometry available')
      }

      // Build complete route with legs data
      const completeRoute = [
        {
          type: 'home-start' as const,
          location: nurse.homeAddress,
          coordinates: [nurse.homeLongitude, nurse.homeLatitude] as [number, number],
          estimatedTime: 0,
          distance: 0
        },
        ...optimizedVisits.map((visit, index) => ({
          type: 'visit' as const,
          visit,
          location: visit.patientAddress,
          coordinates: [visit.patientLongitude, visit.patientLatitude] as [number, number],
          estimatedTime: trip.legs[index]?.duration || 0,
          distance: trip.legs[index]?.distance || 0
        })),
        {
          type: 'home-end' as const,
          location: nurse.homeAddress,
          coordinates: [nurse.homeLongitude, nurse.homeLatitude] as [number, number],
          estimatedTime: trip.legs[trip.legs.length - 1]?.duration || 0,
          distance: trip.legs[trip.legs.length - 1]?.distance || 0
        }
      ]

      return {
        nurseId: nurse.id,
        nurseName: nurse.name,
        optimizedVisits: optimizedVisits as unknown as Visit[],
        totalDistance: trip.distance,
        totalDuration: trip.duration,
        geometry,
        completeRoute,
        legs: trip.legs.map((leg: any) => ({
          duration: leg.duration,
          distance: leg.distance
        }))
      }
    } catch (error) {
      console.error('Error in v1 optimization:', error)
      throw error
    }
  }

  // Simple fallback optimization algorithm
  static optimizeRouteSimple(nurse: Nurse, visits: Visit[]): OptimizedRoute {
    if (visits.length === 0) {
      return {
        nurseId: nurse.id,
        nurseName: nurse.name,
        optimizedVisits: [],
        totalDistance: 0,
        totalDuration: 0,
        geometry: null,
        completeRoute: [
          {
            type: 'home-start',
            location: nurse.homeAddress,
            coordinates: [nurse.homeLongitude, nurse.homeLatitude],
            estimatedTime: 0,
            distance: 0
          },
          {
            type: 'home-end',
            location: nurse.homeAddress,
            coordinates: [nurse.homeLongitude, nurse.homeLatitude],
            estimatedTime: 0,
            distance: 0
          }
        ],
        legs: []
      }
    }

    // Simple nearest neighbor algorithm
    const unvisited = [...visits]
    const optimizedVisits: Visit[] = []
    let currentLocation = [nurse.homeLongitude, nurse.homeLatitude]
    let totalDistance = 0

    while (unvisited.length > 0) {
      let nearestIndex = 0
      let nearestDistance = this.calculateDistance(
        currentLocation[0], currentLocation[1],
        unvisited[0].patientLongitude, unvisited[0].patientLatitude
      )

      for (let i = 1; i < unvisited.length; i++) {
        const distance = this.calculateDistance(
          currentLocation[0], currentLocation[1],
          unvisited[i].patientLongitude, unvisited[i].patientLatitude
        )
        if (distance < nearestDistance) {
          nearestDistance = distance
          nearestIndex = i
        }
      }

      const nearestVisit = unvisited.splice(nearestIndex, 1)[0]
      optimizedVisits.push(nearestVisit)
      totalDistance += nearestDistance
      currentLocation = [nearestVisit.patientLongitude, nearestVisit.patientLatitude]
    }

    // Add distance back to home
    const distanceToHome = this.calculateDistance(
      currentLocation[0], currentLocation[1],
      nurse.homeLongitude, nurse.homeLatitude
    )
    totalDistance += distanceToHome

    return {
      nurseId: nurse.id,
      nurseName: nurse.name,
      optimizedVisits: optimizedVisits as unknown as Visit[],
      totalDistance,
      totalDuration: totalDistance / 1000 * 60, // Rough estimate: 1 minute per km
      geometry: null,
      completeRoute: [
        {
          type: 'home-start',
          location: nurse.homeAddress,
          coordinates: [nurse.homeLongitude, nurse.homeLatitude],
          estimatedTime: 0,
          distance: 0
        },
        ...optimizedVisits.map((visit, index) => ({
          type: 'visit' as const,
          visit,
          location: visit.patientAddress,
          coordinates: [visit.patientLongitude, visit.patientLatitude] as [number, number],
          estimatedTime: 0,
          distance: 0
        })),
        {
          type: 'home-end',
          location: nurse.homeAddress,
          coordinates: [nurse.homeLongitude, nurse.homeLatitude],
          estimatedTime: 0,
          distance: distanceToHome
        }
      ],
      legs: optimizedVisits.map(() => ({
        duration: 0,
        distance: 0
      }))
    }
  }

  private static calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3 // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180
    const φ2 = lat2 * Math.PI / 180
    const Δφ = (lat2 - lat1) * Math.PI / 180
    const Δλ = (lon2 - lon1) * Math.PI / 180

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) *
      Math.sin(Δλ / 2) * Math.sin(Δλ / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

    return R * c
  }
}
