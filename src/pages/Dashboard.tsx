
import React, { useState, useEffect } from 'react'
import { 
  Users, 
  Stethoscope, 
  Clock, 
  Settings, 
  CalendarCheck, 
  Plus,
  TrendingUp,
  Calendar,
  AlertTriangle
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { lumi } from '../lib/lumi'

interface Stats {
  especialistas: number
  residentes: number
  indisponibilidades: number
  asignaciones: number
}

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<Stats>({
    especialistas: 0,
    residentes: 0,
    indisponibilidades: 0,
    asignaciones: 0
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchStats()
  }, [])

  const fetchStats = async () => {
    try {
      setLoading(true)
      
      const [especialistasRes, residentesRes, indisponibilidadesRes, asignacionesRes] = await Promise.allSettled([
        lumi.entities.especialistas.list(),
        lumi.entities.residentes.list(),
        lumi.entities.indisponibilidades.list(),
        lumi.entities.asignaciones_especificas.list()
      ])
      
      setStats({
        especialistas: especialistasRes.status === 'fulfilled' ? (especialistasRes.value?.list?.length || 0) : 0,
        residentes: residentesRes.status === 'fulfilled' ? (residentesRes.value?.list?.length || 0) : 0,
        indisponibilidades: indisponibilidadesRes.status === 'fulfilled' ? (indisponibilidadesRes.value?.list?.length || 0) : 0,
        asignaciones: asignacionesRes.status === 'fulfilled' ? (asignacionesRes.value?.list?.length || 0) : 0
      })
    } catch (error) {
      console.error('Error al cargar estadísticas:', error)
    } finally {
      setLoading(false)
    }
  }

  const statCards = [
    {
      title: 'Especialistas',
      value: stats.especialistas,
      icon: Stethoscope,
      color: 'bg-emerald-500',
      bgColor: 'bg-emerald-50',
      textColor: 'text-emerald-700',
      link: '/especialistas'
    },
    {
      title: 'Residentes',
      value: stats.residentes,
      icon: Users,
      color: 'bg-purple-500',
      bgColor: 'bg-purple-50',
      textColor: 'text-purple-700',
      link: '/residentes'
    },
    {
      title: 'Indisponibilidades',
      value: stats.indisponibilidades,
      icon: Clock,
      color: 'bg-orange-500',
      bgColor: 'bg-orange-50',
      textColor: 'text-orange-700',
      link: '/indisponibilidades'
    },
    {
      title: 'Asignaciones',
      value: stats.asignaciones,
      icon: Settings,
      color: 'bg-red-500',
      bgColor: 'bg-red-50',
      textColor: 'text-red-700',
      link: '/asignaciones'
    }
  ]

  const quickActions = [
    {
      title: 'Añadir Especialista',
      description: 'Registrar nuevo médico especialista',
      icon: Stethoscope,
      color: 'bg-emerald-600 hover:bg-emerald-700',
      link: '/especialistas'
    },
    {
      title: 'Añadir Residente',
      description: 'Registrar nuevo médico residente',
      icon: Users,
      color: 'bg-purple-600 hover:bg-purple-700',
      link: '/residentes'
    },
    {
      title: 'Nueva Indisponibilidad',
      description: 'Registrar período no disponible',
      icon: Clock,
      color: 'bg-orange-600 hover:bg-orange-700',
      link: '/indisponibilidades'
    },
    {
      title: 'Generar Guardias',
      description: 'Crear calendario de guardias del mes',
      icon: CalendarCheck,
      color: 'bg-indigo-600 hover:bg-indigo-700',
      link: '/generar-guardias'
    }
  ]

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">Panel de control del sistema de guardias médicas</p>
        </div>
        <div className="flex items-center space-x-2">
          <Calendar className="h-5 w-5 text-gray-400" />
          <span className="text-sm text-gray-600">
            {new Date().toLocaleDateString('es-ES', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </span>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon
          return (
            <Link 
              key={index}
              to={stat.link}
              className="group block"
            >
              <div className={`${stat.bgColor} rounded-xl p-6 border border-gray-200 hover:shadow-lg transition-all duration-200 group-hover:scale-105`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-sm font-medium ${stat.textColor}`}>{stat.title}</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">
                      {loading ? (
                        <div className="animate-pulse bg-gray-300 h-8 w-16 rounded"></div>
                      ) : (
                        stat.value
                      )}
                    </p>
                  </div>
                  <div className={`${stat.color} p-3 rounded-lg`}>
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center space-x-2 mb-6">
          <TrendingUp className="h-6 w-6 text-indigo-600" />
          <h2 className="text-xl font-semibold text-gray-900">Acciones Rápidas</h2>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map((action, index) => {
            const Icon = action.icon
            return (
              <Link
                key={index}
                to={action.link}
                className={`${action.color} text-white p-4 rounded-lg flex flex-col items-center text-center space-y-2 transition-colors group`}
              >
                <Icon className="h-8 w-8 group-hover:scale-110 transition-transform" />
                <div>
                  <h3 className="font-medium text-sm">{action.title}</h3>
                  <p className="text-xs opacity-90">{action.description}</p>
                </div>
              </Link>
            )
          })}
        </div>
      </div>

      {/* System Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sistema Info */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Estado del Sistema</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Total de médicos</span>
              <span className="font-medium">{stats.especialistas + stats.residentes}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Indisponibilidades activas</span>
              <span className="font-medium">{stats.indisponibilidades}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Asignaciones específicas</span>
              <span className="font-medium">{stats.asignaciones}</span>
            </div>
          </div>
        </div>

        {/* Getting Started */}
        <div className="bg-blue-50 rounded-xl border border-blue-200 p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-4">Primeros Pasos</h3>
          <div className="space-y-3 text-sm">
            <div className="flex items-start space-x-2">
              <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold">1</div>
              <div>
                <p className="text-blue-800 font-medium">Registra médicos</p>
                <p className="text-blue-600">Añade especialistas y residentes al sistema</p>
              </div>
            </div>
            <div className="flex items-start space-x-2">
              <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold">2</div>
              <div>
                <p className="text-blue-800 font-medium">Configura indisponibilidades</p>
                <p className="text-blue-600">Marca vacaciones y períodos no disponibles</p>
              </div>
            </div>
            <div className="flex items-start space-x-2">
              <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold">3</div>
              <div>
                <p className="text-blue-800 font-medium">Genera guardias</p>
                <p className="text-blue-600">Crea el calendario automático del mes</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sistema de alertas */}
      {(stats.especialistas === 0 || stats.residentes === 0) && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="h-5 w-5 text-yellow-600" />
            <span className="text-yellow-800 font-medium">Configuración incompleta</span>
          </div>
          <p className="text-yellow-700 mt-1">
            {stats.especialistas === 0 && stats.residentes === 0 
              ? 'Necesitas agregar especialistas y residentes para generar guardias.'
              : stats.especialistas === 0 
                ? 'Agrega al menos un especialista para generar guardias.'
                : 'Agrega al menos un residente para generar guardias.'
            }
          </p>
        </div>
      )}
    </div>
  )
}

export default Dashboard
