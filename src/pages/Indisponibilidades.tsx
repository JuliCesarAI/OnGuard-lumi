
import React, { useState, useEffect } from 'react'
import { Clock, Plus, Edit2, Trash2, X, Save, Calendar, AlertTriangle, CheckCircle, User } from 'lucide-react'
import toast from 'react-hot-toast'
import { format, parseISO, isSameDay, addDays } from 'date-fns'
import { es } from 'date-fns/locale'
import { lumi } from '../lib/lumi'

interface Especialista {
  _id: string
  nombre: string
  apellidos?: string
  especialidad?: string
  activo?: boolean
}

interface Residente {
  _id: string
  nombre: string
  apellidos?: string
  anoResidencia?: number
  especialidadFormacion?: string
  activo?: boolean
}

interface Indisponibilidad {
  _id: string
  medicoId: string
  tipoMedico: 'especialista' | 'residente'
  fechaInicio: string
  fechaFin: string
  motivo: string
  createdAt?: string
  updatedAt?: string
}

const Indisponibilidades: React.FC = () => {
  const [loading, setLoading] = useState(false)
  const [indisponibilidades, setIndisponibilidades] = useState<Indisponibilidad[]>([])
  const [especialistas, setEspecialistas] = useState<Especialista[]>([])
  const [residentes, setResidentes] = useState<Residente[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    medicoId: '',
    tipoMedico: 'especialista' as 'especialista' | 'residente',
    fechaInicio: '',
    fechaFin: '',
    motivo: ''
  })
  const [filterTipo, setFilterTipo] = useState<'todos' | 'especialista' | 'residente'>('todos')
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      
      const [indisponibilidadesRes, especialistasRes, residentesRes] = await Promise.allSettled([
        lumi.entities.indisponibilidades.list(),
        lumi.entities.especialistas.list(),
        lumi.entities.residentes.list()
      ])
      
      if (indisponibilidadesRes.status === 'fulfilled') {
        const indisponibilidadesData = indisponibilidadesRes.value?.list || []
        setIndisponibilidades(indisponibilidadesData)
      } else {
        setIndisponibilidades([])
        console.error('Error al cargar indisponibilidades:', indisponibilidadesRes.reason)
      }
      
      if (especialistasRes.status === 'fulfilled') {
        const especialistasData = especialistasRes.value?.list || []
        setEspecialistas(especialistasData.filter((e: Especialista) => e.activo !== false))
      } else {
        setEspecialistas([])
      }
      
      if (residentesRes.status === 'fulfilled') {
        const residentesData = residentesRes.value?.list || []
        setResidentes(residentesData.filter((r: Residente) => r.activo !== false))
      } else {
        setResidentes([])
      }
      
    } catch (error) {
      console.error('Error al cargar datos:', error)
      toast.error('Error al cargar datos del sistema')
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setFormData({
      medicoId: '',
      tipoMedico: 'especialista',
      fechaInicio: '',
      fechaFin: '',
      motivo: ''
    })
    setEditingId(null)
    setShowForm(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.medicoId || !formData.fechaInicio || !formData.fechaFin) {
      toast.error('Por favor completa todos los campos obligatorios')
      return
    }

    // Validar que la fecha de fin no sea anterior a la de inicio
    const fechaInicio = new Date(formData.fechaInicio)
    const fechaFin = new Date(formData.fechaFin)
    
    if (fechaFin < fechaInicio) {
      toast.error('La fecha de fin no puede ser anterior a la fecha de inicio')
      return
    }

    try {
      const indisponibilidadData = {
        ...formData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }

      if (editingId) {
        await lumi.entities.indisponibilidades.update(editingId, {
          ...indisponibilidadData,
          updatedAt: new Date().toISOString()
        })
        toast.success('Indisponibilidad actualizada correctamente')
      } else {
        await lumi.entities.indisponibilidades.create(indisponibilidadData)
        toast.success('Indisponibilidad creada correctamente')
      }

      await fetchData()
      resetForm()
    } catch (error) {
      console.error('Error al guardar indisponibilidad:', error)
      toast.error('Error al guardar la indisponibilidad')
    }
  }

  const handleEdit = (indisponibilidad: Indisponibilidad) => {
    setFormData({
      medicoId: indisponibilidad.medicoId,
      tipoMedico: indisponibilidad.tipoMedico,
      fechaInicio: indisponibilidad.fechaInicio.split('T')[0],
      fechaFin: indisponibilidad.fechaFin.split('T')[0],
      motivo: indisponibilidad.motivo || ''
    })
    setEditingId(indisponibilidad._id)
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('¿Estás seguro de que quieres eliminar esta indisponibilidad?')) {
      return
    }

    try {
      await lumi.entities.indisponibilidades.delete(id)
      toast.success('Indisponibilidad eliminada correctamente')
      await fetchData()
    } catch (error) {
      console.error('Error al eliminar indisponibilidad:', error)
      toast.error('Error al eliminar la indisponibilidad')
    }
  }

  const getNombreCompleto = (medico: Especialista | Residente) => {
    const apellidos = medico.apellidos ? ` ${medico.apellidos}` : ''
    return `${medico.nombre}${apellidos}`
  }

  const getMedicoInfo = (medicoId: string, tipoMedico: 'especialista' | 'residente') => {
    if (tipoMedico === 'especialista') {
      const especialista = especialistas.find(e => e._id === medicoId)
      return especialista ? {
        nombre: getNombreCompleto(especialista),
        detalle: especialista.especialidad || 'Especialista'
      } : { nombre: 'Especialista no encontrado', detalle: '' }
    } else {
      const residente = residentes.find(r => r._id === medicoId)
      return residente ? {
        nombre: getNombreCompleto(residente),
        detalle: residente.anoResidencia ? `R${residente.anoResidencia}` : 'Residente'
      } : { nombre: 'Residente no encontrado', detalle: '' }
    }
  }

  // 🚨 NUEVA FUNCIÓN: Crear indisponibilidad de un solo día
  const crearIndisponibilidadUnDia = async (fecha: string) => {
    if (!formData.medicoId || !formData.tipoMedico) {
      toast.error('Selecciona un médico primero')
      return
    }

    try {
      const indisponibilidadData = {
        medicoId: formData.medicoId,
        tipoMedico: formData.tipoMedico,
        fechaInicio: fecha,
        fechaFin: fecha,
        motivo: formData.motivo || 'Indisponibilidad de un día',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }

      await lumi.entities.indisponibilidades.create(indisponibilidadData)
      toast.success(`Indisponibilidad creada para el ${format(parseISO(fecha), 'dd/MM/yyyy')}`)
      await fetchData()
    } catch (error) {
      console.error('Error al crear indisponibilidad de un día:', error)
      toast.error('Error al crear la indisponibilidad')
    }
  }

  const filteredIndisponibilidades = indisponibilidades.filter(indis => {
    const medicoInfo = getMedicoInfo(indis.medicoId, indis.tipoMedico)
    const matchesSearch = medicoInfo.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         indis.motivo.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesFilter = filterTipo === 'todos' || indis.tipoMedico === filterTipo
    
    return matchesSearch && matchesFilter
  })

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        <span className="ml-3 text-gray-600">Cargando indisponibilidades...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <Clock className="h-8 w-8 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Indisponibilidades</h1>
            <p className="text-gray-600">Gestión de períodos no disponibles para guardias</p>
          </div>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
        >
          <Plus className="h-5 w-5" />
          <span>Nueva Indisponibilidad</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
          <div className="flex items-center space-x-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tipo de médico
              </label>
              <select
                value={filterTipo}
                onChange={(e) => setFilterTipo(e.target.value as any)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="todos">Todos</option>
                <option value="especialista">Especialistas</option>
                <option value="residente">Residentes</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Buscar
              </label>
              <input
                type="text"
                placeholder="Buscar por nombre o motivo..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="text-sm text-gray-600">
            Total: {filteredIndisponibilidades.length} indisponibilidades
          </div>
        </div>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingId ? 'Editar Indisponibilidad' : 'Nueva Indisponibilidad'}
              </h2>
              <button
                onClick={resetForm}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo de médico *
                </label>
                <select
                  value={formData.tipoMedico}
                  onChange={(e) => setFormData({
                    ...formData,
                    tipoMedico: e.target.value as 'especialista' | 'residente',
                    medicoId: '' // Reset médico cuando cambia el tipo
                  })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="especialista">Especialista</option>
                  <option value="residente">Residente</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Médico *
                </label>
                <select
                  value={formData.medicoId}
                  onChange={(e) => setFormData({ ...formData, medicoId: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="">Seleccionar médico</option>
                  {formData.tipoMedico === 'especialista' 
                    ? especialistas.map(esp => (
                        <option key={esp._id} value={esp._id}>
                          {getNombreCompleto(esp)} {esp.especialidad ? `- ${esp.especialidad}` : ''}
                        </option>
                      ))
                    : residentes.map(res => (
                        <option key={res._id} value={res._id}>
                          {getNombreCompleto(res)} {res.anoResidencia ? `- R${res.anoResidencia}` : ''}
                        </option>
                      ))
                  }
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Fecha inicio *
                  </label>
                  <input
                    type="date"
                    value={formData.fechaInicio}
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      fechaInicio: e.target.value,
                      // Si no hay fecha fin o es anterior a la nueva fecha inicio, actualizarla
                      fechaFin: !formData.fechaFin || formData.fechaFin < e.target.value 
                        ? e.target.value 
                        : formData.fechaFin
                    })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Fecha fin *
                  </label>
                  <input
                    type="date"
                    value={formData.fechaFin}
                    onChange={(e) => setFormData({ ...formData, fechaFin: e.target.value })}
                    min={formData.fechaInicio}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* 🚨 BOTONES PARA CREAR INDISPONIBILIDAD DE UN DÍA */}
              {formData.medicoId && formData.fechaInicio && (
                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-sm text-blue-800 mb-2">Acciones rápidas:</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => crearIndisponibilidadUnDia(formData.fechaInicio)}
                      className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded transition-colors"
                    >
                      Solo {format(parseISO(formData.fechaInicio), 'dd/MM')}
                    </button>
                    {formData.fechaInicio !== formData.fechaFin && formData.fechaFin && (
                      <button
                        type="button"
                        onClick={() => crearIndisponibilidadUnDia(formData.fechaFin)}
                        className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded transition-colors"
                      >
                        Solo {format(parseISO(formData.fechaFin), 'dd/MM')}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Motivo {/* 🚨 REMOVIDO: (opcional) - ya no es required */}
                </label>
                <textarea
                  value={formData.motivo}
                  onChange={(e) => setFormData({ ...formData, motivo: e.target.value })}
                  placeholder="Describe el motivo de la indisponibilidad (opcional)"
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-lg flex items-center justify-center space-x-2 transition-colors"
                >
                  <Save className="h-4 w-4" />
                  <span>{editingId ? 'Actualizar' : 'Crear'}</span>
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lista de indisponibilidades */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {filteredIndisponibilidades.length === 0 ? (
          <div className="p-12 text-center">
            <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No hay indisponibilidades</h3>
            <p className="text-gray-600 mb-4">
              {searchTerm || filterTipo !== 'todos' 
                ? 'No se encontraron indisponibilidades con los filtros aplicados'
                : 'Comienza creando la primera indisponibilidad'
              }
            </p>
            {(!searchTerm && filterTipo === 'todos') && (
              <button
                onClick={() => setShowForm(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg transition-colors"
              >
                Crear primera indisponibilidad
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Médico
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Período
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Duración
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Motivo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Estado
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredIndisponibilidades.map((indisponibilidad) => {
                  const medicoInfo = getMedicoInfo(indisponibilidad.medicoId, indisponibilidad.tipoMedico)
                  const fechaInicio = parseISO(indisponibilidad.fechaInicio)
                  const fechaFin = parseISO(indisponibilidad.fechaFin)
                  const esUnDia = isSameDay(fechaInicio, fechaFin)
                  const hoy = new Date()
                  const estaActivo = hoy >= fechaInicio && hoy <= fechaFin
                  const yaTermino = hoy > fechaFin
                  
                  // Calcular duración en días
                  const duracionDias = Math.ceil((fechaFin.getTime() - fechaInicio.getTime()) / (1000 * 60 * 60 * 24)) + 1

                  return (
                    <tr key={indisponibilidad._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <User className={`h-5 w-5 mr-3 ${
                            indisponibilidad.tipoMedico === 'especialista' 
                              ? 'text-emerald-600' 
                              : 'text-purple-600'
                          }`} />
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {medicoInfo.nombre}
                            </div>
                            <div className="text-sm text-gray-500">
                              {medicoInfo.detalle}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {esUnDia 
                            ? format(fechaInicio, 'dd/MM/yyyy', { locale: es })
                            : `${format(fechaInicio, 'dd/MM/yyyy', { locale: es })} - ${format(fechaFin, 'dd/MM/yyyy', { locale: es })}`
                          }
                        </div>
                        <div className="text-xs text-gray-500">
                          {esUnDia ? 'Un día' : `${duracionDias} días`}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          esUnDia 
                            ? 'bg-blue-100 text-blue-800' 
                            : duracionDias <= 3
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {duracionDias} {duracionDias === 1 ? 'día' : 'días'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900 max-w-xs truncate" title={indisponibilidad.motivo}>
                          {indisponibilidad.motivo || 'Sin motivo especificado'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          yaTermino
                            ? 'bg-gray-100 text-gray-800'
                            : estaActivo
                            ? 'bg-red-100 text-red-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {yaTermino ? 'Terminada' : estaActivo ? 'Activa' : 'Programada'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => handleEdit(indisponibilidad)}
                            className="text-indigo-600 hover:text-indigo-900 transition-colors"
                            title="Editar"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(indisponibilidad._id)}
                            className="text-red-600 hover:text-red-900 transition-colors"
                            title="Eliminar"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default Indisponibilidades
