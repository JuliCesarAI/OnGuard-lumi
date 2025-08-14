
import React, { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, Search, Settings, Calendar, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { lumi } from '../lib/lumi'

interface AsignacionEspecifica {
  _id: string
  medicoId: string
  tipoMedico: 'especialista' | 'residente'
  fecha: string
  tipoAsignacion: 'puntual' | 'manual' | 'estancia'
  observaciones?: string
  prioridad?: number
}

interface Medico {
  _id: string
  nombre: string
  apellidos: string
  especialidad?: string
  especialidadFormacion?: string
  anoResidencia?: number
}

const tiposAsignacion = [
  { 
    value: 'puntual', 
    label: 'Puntual', 
    color: 'bg-blue-100 text-blue-800',
    description: 'Guardia específica solicitada, el resto se planifica automáticamente'
  },
  { 
    value: 'manual', 
    label: 'Manual', 
    color: 'bg-green-100 text-green-800',
    description: 'Solo guardias asignadas manualmente, no se planifican automáticamente'
  },
  { 
    value: 'estancia', 
    label: 'Estancia', 
    color: 'bg-purple-100 text-purple-800',
    description: 'Guardia de estancia, puede ser solo especialista'
  }
]

const AsignacionesEspecificas: React.FC = () => {
  const [asignaciones, setAsignaciones] = useState<AsignacionEspecifica[]>([])
  const [especialistas, setEspecialistas] = useState<Medico[]>([])
  const [residentes, setResidentes] = useState<Medico[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingAsignacion, setEditingAsignacion] = useState<AsignacionEspecifica | null>(null)
  const [eliminandoTodos, setEliminandoTodos] = useState(false)
  const [formData, setFormData] = useState({
    medicoId: '',
    tipoMedico: 'especialista' as 'especialista' | 'residente',
    fecha: '',
    tipoAsignacion: 'puntual' as 'puntual' | 'manual' | 'estancia',
    observaciones: '',
    prioridad: 3
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      const [asignacionesRes, especialistasRes, residentesRes] = await Promise.all([
        lumi.entities.asignaciones_especificas.list(),
        lumi.entities.especialistas.list(),
        lumi.entities.residentes.list()
      ])
      
      setAsignaciones(asignacionesRes?.list || [])
      setEspecialistas(especialistasRes?.list || [])
      setResidentes(residentesRes?.list || [])
    } catch (error) {
      console.error('Error al cargar datos:', error)
      toast.error('Error al cargar datos')
    } finally {
      setLoading(false)
    }
  }

  const getMedicoNombre = (medicoId: string, tipoMedico: string) => {
    const medicos = tipoMedico === 'especialista' ? especialistas : residentes
    const medico = medicos.find(m => m._id === medicoId)
    if (!medico) return 'Médico no encontrado'
    
    const anoResidencia = medico.anoResidencia ? ` (R${medico.anoResidencia})` : ''
    return `${medico.nombre} ${medico.apellidos}${anoResidencia}`
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      // CORRECCIÓN: Usar la fecha tal como se ingresa, sin conversión que cause desfase
      const fechaSeleccionada = formData.fecha
      const [year, month, day] = fechaSeleccionada.split('-').map(Number)
      
      // Crear fecha exacta sin desfase de zona horaria
      const fechaCorrecta = new Date(year, month - 1, day, 12, 0, 0) // Mediodía para evitar problemas de zona horaria
      
      const asignacionData = {
        ...formData,
        fecha: fechaCorrecta.toISOString(),
        prioridad: Number(formData.prioridad),
        creator: 'admin',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }

      if (editingAsignacion) {
        await lumi.entities.asignaciones_especificas.update(editingAsignacion._id, {
          ...asignacionData,
          updatedAt: new Date().toISOString()
        })
        toast.success('Asignación actualizada correctamente')
      } else {
        await lumi.entities.asignaciones_especificas.create(asignacionData)
        toast.success('Asignación creada correctamente')
      }

      await fetchData()
      handleCloseModal()
    } catch (error) {
      console.error('Error al guardar asignación:', error)
      toast.error('Error al guardar asignación')
    }
  }

  const handleEdit = (asignacion: AsignacionEspecifica) => {
    setEditingAsignacion(asignacion)
    
    // CORRECCIÓN: Convertir correctamente la fecha para edición sin desfase
    try {
      const fechaAsignacion = new Date(asignacion.fecha)
      const year = fechaAsignacion.getFullYear()
      const month = String(fechaAsignacion.getMonth() + 1).padStart(2, '0')
      const day = String(fechaAsignacion.getDate()).padStart(2, '0')
      const fechaFormateada = `${year}-${month}-${day}`
      
      setFormData({
        medicoId: asignacion.medicoId,
        tipoMedico: asignacion.tipoMedico,
        fecha: fechaFormateada,
        tipoAsignacion: asignacion.tipoAsignacion,
        observaciones: asignacion.observaciones || '',
        prioridad: asignacion.prioridad || 3
      })
    } catch (error) {
      console.error('Error al formatear fecha para edición:', error)
      // Fallback en caso de error
      setFormData({
        medicoId: asignacion.medicoId,
        tipoMedico: asignacion.tipoMedico,
        fecha: '',
        tipoAsignacion: asignacion.tipoAsignacion,
        observaciones: asignacion.observaciones || '',
        prioridad: asignacion.prioridad || 3
      })
    }
    
    setShowModal(true)
  }

  const handleDelete = async (id: string) => {
    if (confirm('¿Estás seguro de eliminar esta asignación específica?')) {
      try {
        await lumi.entities.asignaciones_especificas.delete(id)
        toast.success('Asignación eliminada correctamente')
        await fetchData()
      } catch (error) {
        console.error('Error al eliminar asignación:', error)
        toast.error('Error al eliminar asignación')
      }
    }
  }

  const handleDeleteAll = async () => {
    if (asignaciones.length === 0) {
      toast.error('No hay asignaciones para eliminar')
      return
    }

    if (confirm(`¿Estás seguro de eliminar TODAS las ${asignaciones.length} asignaciones específicas? Esta acción no se puede deshacer.`)) {
      try {
        setEliminandoTodos(true)
        const ids = asignaciones.map(asig => asig._id)
        await lumi.entities.asignaciones_especificas.deleteMany(ids)
        toast.success(`${asignaciones.length} asignaciones eliminadas correctamente`)
        await fetchData()
      } catch (error) {
        console.error('Error al eliminar todas las asignaciones:', error)
        toast.error('Error al eliminar todas las asignaciones')
      } finally {
        setEliminandoTodos(false)
      }
    }
  }

  const handleCloseModal = () => {
    setShowModal(false)
    setEditingAsignacion(null)
    setFormData({
      medicoId: '',
      tipoMedico: 'especialista',
      fecha: '',
      tipoAsignacion: 'puntual',
      observaciones: '',
      prioridad: 3
    })
  }

  const filteredAsignaciones = asignaciones.filter(asignacion => {
    const nombreMedico = getMedicoNombre(asignacion.medicoId, asignacion.tipoMedico)
    const tipoLabel = tiposAsignacion.find(t => t.value === asignacion.tipoAsignacion)?.label || ''
    
    return nombreMedico.toLowerCase().includes(searchTerm.toLowerCase()) ||
           tipoLabel.toLowerCase().includes(searchTerm.toLowerCase())
  })

  const getMedicosList = () => {
    return formData.tipoMedico === 'especialista' ? especialistas : residentes
  }

  const getPrioridadColor = (prioridad: number) => {
    switch (prioridad) {
      case 1: return 'bg-red-100 text-red-800'
      case 2: return 'bg-orange-100 text-orange-800'
      case 3: return 'bg-yellow-100 text-yellow-800'
      case 4: return 'bg-blue-100 text-blue-800'
      case 5: return 'bg-gray-100 text-gray-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getPrioridadLabel = (prioridad: number) => {
    switch (prioridad) {
      case 1: return 'Muy Alta'
      case 2: return 'Alta'
      case 3: return 'Media'
      case 4: return 'Baja'
      case 5: return 'Muy Baja'
      default: return 'Media'
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <Settings className="h-8 w-8 text-red-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Asignación Específica</h1>
            <p className="text-gray-600">Gestión de guardias específicas: Puntual, Manual y Estancia</p>
          </div>
        </div>
        <div className="flex space-x-2">
          {asignaciones.length > 0 && (
            <button
              onClick={handleDeleteAll}
              disabled={eliminandoTodos}
              className="bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
            >
              <Trash2 className="h-5 w-5" />
              <span>{eliminandoTodos ? 'Eliminando...' : 'Eliminar Todos'}</span>
            </button>
          )}
          <button
            onClick={() => setShowModal(true)}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
          >
            <Plus className="h-5 w-5" />
            <span>Añadir Asignación</span>
          </button>
        </div>
      </div>

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {tiposAsignacion.map((tipo) => (
          <div key={tipo.value} className="bg-white rounded-lg p-4 border border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <span className={`px-2 py-1 text-xs font-medium rounded-full ${tipo.color}`}>
                {tipo.label}
              </span>
              <Calendar className="h-4 w-4 text-gray-400" />
            </div>
            <p className="text-sm text-gray-600">{tipo.description}</p>
          </div>
        ))}
      </div>

      {/* Warning sobre eliminar todos */}
      {asignaciones.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="h-5 w-5 text-yellow-600" />
            <span className="text-yellow-800 font-medium">Eliminar todas las asignaciones</span>
          </div>
          <p className="text-yellow-700 mt-1">
            Tienes {asignaciones.length} asignaciones específicas registradas. Puedes eliminarlas todas con el botón "Eliminar Todos".
          </p>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar asignaciones..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
        />
      </div>

      {/* Asignaciones List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Médico
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tipo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Fecha
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Asignación
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Prioridad
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Observaciones
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredAsignaciones.map((asignacion) => {
                  const tipoInfo = tiposAsignacion.find(t => t.value === asignacion.tipoAsignacion)
                  
                  return (
                    <tr key={asignacion._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {getMedicoNombre(asignacion.medicoId, asignacion.tipoMedico)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          asignacion.tipoMedico === 'especialista' 
                            ? 'bg-emerald-100 text-emerald-800' 
                            : 'bg-purple-100 text-purple-800'
                        }`}>
                          {asignacion.tipoMedico === 'especialista' ? 'Especialista' : 'Residente'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center text-sm text-gray-900">
                          <Calendar className="h-4 w-4 text-gray-400 mr-1" />
                          {format(parseISO(asignacion.fecha), 'dd/MM/yyyy', { locale: es })}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${tipoInfo?.color}`}>
                          {tipoInfo?.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${getPrioridadColor(asignacion.prioridad || 3)}`}>
                          {getPrioridadLabel(asignacion.prioridad || 3)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900 max-w-xs truncate">
                          {asignacion.observaciones || '-'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleEdit(asignacion)}
                            className="text-blue-600 hover:text-blue-900 p-1"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(asignacion._id)}
                            className="text-red-600 hover:text-red-900 p-1"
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
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {editingAsignacion ? 'Editar Asignación' : 'Añadir Asignación'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo de Médico
                </label>
                <select
                  required
                  value={formData.tipoMedico}
                  onChange={(e) => setFormData({
                    ...formData, 
                    tipoMedico: e.target.value as 'especialista' | 'residente',
                    medicoId: ''
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                >
                  <option value="especialista">Especialista</option>
                  <option value="residente">Residente</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Médico
                </label>
                <select
                  required
                  value={formData.medicoId}
                  onChange={(e) => setFormData({...formData, medicoId: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                >
                  <option value="">Seleccionar médico</option>
                  {getMedicosList().map(medico => (
                    <option key={medico._id} value={medico._id}>
                      {medico.nombre} {medico.apellidos}
                      {medico.anoResidencia ? ` (R${medico.anoResidencia})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fecha
                </label>
                <input
                  type="date"
                  required
                  value={formData.fecha}
                  onChange={(e) => setFormData({...formData, fecha: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo de Asignación
                </label>
                <select
                  required
                  value={formData.tipoAsignacion}
                  onChange={(e) => setFormData({...formData, tipoAsignacion: e.target.value as 'puntual' | 'manual' | 'estancia'})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                >
                  {tiposAsignacion.map(tipo => (
                    <option key={tipo.value} value={tipo.value}>{tipo.label}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  {tiposAsignacion.find(t => t.value === formData.tipoAsignacion)?.description}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Prioridad
                </label>
                <select
                  value={formData.prioridad}
                  onChange={(e) => setFormData({...formData, prioridad: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                >
                  <option value={1}>1 - Muy Alta</option>
                  <option value={2}>2 - Alta</option>
                  <option value={3}>3 - Media</option>
                  <option value={4}>4 - Baja</option>
                  <option value={5}>5 - Muy Baja</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Observaciones
                </label>
                <textarea
                  value={formData.observaciones}
                  onChange={(e) => setFormData({...formData, observaciones: e.target.value})}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  placeholder="Observaciones adicionales..."
                />
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-lg transition-colors"
                >
                  {editingAsignacion ? 'Actualizar' : 'Crear'}
                </button>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-2 px-4 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default AsignacionesEspecificas
