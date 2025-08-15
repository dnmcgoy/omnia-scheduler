'use client'

import { Calendar, Users, MapPin, Clock, Shield, Zap, Star, Route } from 'lucide-react'
import { SignInButton, SignUpButton } from '@clerk/nextjs'
import { useEffect } from 'react'

export default function LandingPage() {
  // Ensure dark mode is applied
  useEffect(() => {
    document.documentElement.classList.add('dark')
  }, [])
  return (
    <div 
      className="min-h-screen"
      style={{
        background: 'linear-gradient(to bottom right, #111827, #1f2937)',
        minHeight: '100vh'
      }}
    >
      {/* Header */}
      <header className="bg-gray-900/80 backdrop-blur-sm border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <Calendar className="w-8 h-8 text-blue-400" />
              <h1 className="text-2xl font-bold text-white">Omnia Scheduler</h1>
            </div>
            <div className="flex items-center space-x-4">
              <SignInButton mode="modal">
                <button className="text-gray-300 hover:text-blue-400 font-medium">
                  Sign In
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors">
                  Get Started
                </button>
              </SignUpButton>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-6xl font-bold text-white mb-6">
            Streamline Your
            <span className="text-blue-400"> Home Health Care</span>
            <br />
            Scheduling
          </h2>
          <p className="text-xl text-white mb-8 max-w-3xl mx-auto" style={{ color: 'white' }}>
            Optimize nurse routes, manage patient visits, and improve efficiency with our intelligent scheduling platform designed specifically for home health care providers.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <SignUpButton mode="modal">
              <button className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-lg font-semibold text-lg transition-colors shadow-lg">
                Start Free Trial
              </button>
            </SignUpButton>
            <SignInButton mode="modal">
              <button className="border-2 border-blue-400 text-blue-400 hover:bg-blue-400 hover:text-white px-8 py-4 rounded-lg font-semibold text-lg transition-colors">
                Sign In
              </button>
            </SignInButton>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
            <div className="w-12 h-12 bg-blue-900 rounded-lg flex items-center justify-center mb-4">
              <Route className="w-6 h-6 text-blue-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Smart Route Optimization</h3>
            <p className="text-gray-300">
              AI-powered route optimization reduces travel time and fuel costs while ensuring timely patient care.
            </p>
          </div>

          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
            <div className="w-12 h-12 bg-green-900 rounded-lg flex items-center justify-center mb-4">
              <Users className="w-6 h-6 text-green-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Nurse Management</h3>
            <p className="text-gray-300">
              Efficiently manage nurse schedules, skills, and availability with our comprehensive dashboard.
            </p>
          </div>

          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
            <div className="w-12 h-12 bg-purple-900 rounded-lg flex items-center justify-center mb-4">
              <Calendar className="w-6 h-6 text-purple-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Patient Scheduling</h3>
            <p className="text-gray-300">
              Schedule and manage patient visits with different care types and priority levels.
            </p>
          </div>

          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
            <div className="w-12 h-12 bg-yellow-900 rounded-lg flex items-center justify-center mb-4">
              <Zap className="w-6 h-6 text-yellow-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Real-time Updates</h3>
            <p className="text-gray-300">
              Get instant updates on route changes, patient status, and schedule modifications.
            </p>
          </div>

          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
            <div className="w-12 h-12 bg-red-900 rounded-lg flex items-center justify-center mb-4">
              <Shield className="w-6 h-6 text-red-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">HIPAA Compliant</h3>
            <p className="text-gray-300">
              Patient data is protected with HIPAA-compliant security measures and privacy controls.
            </p>
          </div>

          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
            <div className="w-12 h-12 bg-indigo-900 rounded-lg flex items-center justify-center mb-4">
              <Star className="w-6 h-6 text-indigo-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Analytics & Reporting</h3>
            <p className="text-gray-300">
              Comprehensive analytics help you optimize operations and improve patient care quality.
            </p>
          </div>
        </div>

        {/* CTA Section */}
        <div className="bg-blue-700 rounded-2xl p-8 text-center border border-blue-600">
          <h3 className="text-3xl font-bold text-white mb-4">
            Ready to Transform Your Home Health Care Operations?
          </h3>
          <p className="text-blue-100 mb-6 text-lg">
            Join healthcare providers who are already saving time and improving patient care with Omnia Scheduler.
          </p>
          <SignUpButton mode="modal">
            <button className="bg-white text-blue-600 hover:bg-gray-100 px-8 py-4 rounded-lg font-semibold text-lg transition-colors shadow-lg">
              Get Started Today
            </button>
          </SignUpButton>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="flex items-center justify-center space-x-3 mb-4">
              <Calendar className="w-6 h-6 text-blue-400" />
              <span className="text-xl font-semibold">Omnia Scheduler</span>
            </div>
            <p className="text-gray-400 mb-4">
              Empowering home health care providers with intelligent scheduling solutions.
            </p>
            <div className="flex justify-center space-x-6 text-sm text-gray-400">
              <a href="#" className="hover:text-white transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-white transition-colors">Terms of Service</a>
              <a href="#" className="hover:text-white transition-colors">Support</a>
              <a href="#" className="hover:text-white transition-colors">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
