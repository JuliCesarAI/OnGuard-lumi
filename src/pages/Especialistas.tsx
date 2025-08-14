
import React, { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, Search, Stethoscope } from 'lucide-react'
import toast from 'react-hot-toast'
import { lumi } from '../lib/lumi'

interface Especialista {
  _id: string
  nombre: string
  apellidos?: string
  especialidad?: string
  telefono?: string
  email?: string
  activo?: boolean
  maxGuardiasMes?: number
}

const especialidades = [
  { value: 'cardiologia', label: 'Cardiología' },
  { value: 'neurologia', label: 'Neurología' },
  { value: 'traumatologia', label: 'Traumatología' },
  { value: 'medicina_interna', label: 'Medicina Interna' },
  { value: 'cirugia_general', label: 'Cirugía General' },
  { value: 'pediatria', label: 'Pediatría' },
  { value: 'ginecologia', label: 'Ginecología' },
  { value: 'urologia', label: 'Urología' },
  { value: 'anestesiologia', label: 'Anestesiología' },
  { value: 'radiologia', label: 'Radiología' },
  { value: 'orl', label: 'ORL (Otorrinolaringología)' }
]

const Especialistas: React.FC = () => {
  const [especialistas, setEspecialistas] = useState<Especialista[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingEspecialista, setEditingEspecialista] = useState<Especialista | null>(null)
  const [formData, setFormData] = useState({
    nombre: '',
    apellidos: '',
    especialidad: '',
    telefono: '',
    email: '',
    activo: true,
    maxGuardiasMes: 8
  })

  useEffect(() => {
    fetchEspecialistas()
  }, [])

  const fetchEspecialistas = async () => {
    try {
      setLoading(true)
      const response = await lumi.entities.especialistas.list()
      setEspecialistas(response?.list || [])
    } catch (error) {
      console.error('Error al cargar especialistas:', error)
      toast.error('Error al cargar especialistas')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const especialistaData: any = {
        nombre: formData.nombre,
        creator: 'admin',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }

      // Solo agregar campos opcionales si tienen valor
      if (formData.apellidos.trim()) especialistaData.apellidos = formData.apellidos
      if (formData.especialidad) especialistaData.especialidad = formData.especialidad
      if (formData.telefono.trim()) especialistaData.telefono = formData.telefono
      if (formData.email.trim()) especialistaData.email = formData.email
      if (formData.activo !== undefined) especialistaData.activo = formData.activo
      if (formData.maxGuardiasMes && formData.maxGuardiasMes > 0) {
        especialistaData.maxGuardiasMes = Number(formData.maxGuardiasMes)
      }

      if (editingEspecialista) {
        await lumi.entities.especialistas.update(editingEspecialista._id, {
          ...especialistaData,
          updatedAt: new Date().toISOString()
        })
        toast.success('Especialista actualizado correctamente')
      } else {
        await lumi.entities.especialistas.create(especialistaData)
        toast.success('Especialista creado correctamente')
      }

      await fetchEspecialistas()
      handleCloseModal()
    } catch (error) {
      console.error('Error al guardar especialista:', error)
      toast.error('Error al guardar especialista')
    }
  }

  const handleEdit = (especialista: Especialista) => {
    setEditingEspecialista(especialista)
    setFormData({
      nombre: especialista.nombre,
      apellidos: especialista.apellidos || '',
      especialidad: especialista.especialidad || '',
      telefono: especialista.telefono || '',
      email: especialista.email || '',
      activo: especialista.activo ?? true,
      maxGuardiasMes: especialista.maxGuardiasMes || 8
    })
    setShowModal(true)
  }

  const handleDelete = async (id: string, nombre: string) => {
    if (confirm(`¿Estás seguro de eliminar al especialista ${nombre}?`)) {
      try {
        await lumi.entities.especialistas.delete(id)
        toast.success('Especialista eliminado correctamente')
        await fetchEspecialistas()
      } catch (error) {
        console.error('Error al eliminar especialista:', error)
        toast.error('Error al eliminar especialista')
      }
    }
  }

  const handleCloseModal = () => {
    setShowModal(false)
    setEditingEspecialista(null)
    setFormData({
      nombre: '',
      apellidos: '',
      especialidad: '',
      telefono: '',
      email: '',
      activo: true,
      maxGuardiasMes: 8
    })
  }

  const filteredEspecialistas = especialistas.filter(especialista =>
    especialista.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (especialista.apellidos && especialista.apellidos.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (especialista.especialidad && especialista.especialidad.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <Stethoscope className="h-8 w-8 text-emerald-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Especialistas</h1>
            <p className="text-gray-600">Gestión de médicos especialistas</p>
          </div>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
        >
          <Plus className="h-5 w-5" />
          <span>Añadir Especialista</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar especialistas..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
        />
      </div>

      {/* Especialistas List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {especialistas.length === 0 ? (
            <div className="text-center py-12">
              <Stethoscope className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No hay especialistas</h3>
              <p className="text-gray-500 mb-4">Comienza agregando tu primer especialista</p>
              <button
                onClick={() => setShowModal(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg inline-flex items-center space-x-2"
              >
                <Plus className="h-5 w-5" />
                <span>Añadir Especialista</span>
              </button>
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
                      Especialidad
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Contacto
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Max Guardias/Mes
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Estado
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredEspecialistas.map((especialista) => (
                    <tr key={especialista._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {especialista.nombre} {especialista.apellidos || ''}
                          </div>
                          <div className="text-sm text-gray-500">{especialista.email || '-'}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {especialista.especialidad ? (
                          <span className="px-2 py-1 text-xs font-medium bg-emerald-100 text-emerald-800 rounded-full">
                            {especialidades.find(e => e.value === especialista.especialidad)?.label || especialista.especialidad}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-sm">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {especialista.telefono || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {especialista.maxGuardiasMes || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          especialista.activo !== false
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {especialista.activo !== false ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleEdit(especialista)}
                            className="text-blue-600 hover:text-blue-900 p-1"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(especialista._id, `${especialista.nombre} ${especialista.apellidos || ''}`)}
                            className="text-red-600 hover:text-red-900 p-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {editingEspecialista ? 'Editar Especialista' : 'Añadir Especialista'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.nombre}
                  onChange={(e) => setFormData({...formData, nombre: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="Nombre del especialista"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Apellidos <span className="text-gray-400">(opcional)</span>
                </label>
                <input
                  type="text"
                  value={formData.apellidos}
                  onChange={(e) => setFormData({...formData, apellidos: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="Apellidos del especialista"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Especialidad <span className="text-gray-400">(opcional)</span>
                </label>
                <select
                  value={formData.especialidad}
                  onChange={(e) => setFormData({...formData, especialidad: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                >
                  <option value="">Seleccionar especialidad</option>
                  {especialidades.map(esp => (
                    <option key={esp.value} value={esp.value}>{esp.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Teléfono <span className="text-gray-400">(opcional)</span>
                </label>
                <input
                  type="tel"
                  value={formData.telefono}
                  onChange={(e) => setFormData({...formData, telefono: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="Número de teléfono"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email <span className="text-gray-400">(opcional)</span>
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="Correo electrónico"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Máximo Guardias por Mes <span className="text-gray-400">(opcional)</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max="15"
                  value={formData.maxGuardiasMes}
                  onChange={(e) => setFormData({...formData, maxGuardiasMes: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="Número de guardias"
                />
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="activo"
                  checked={formData.activo}
                  onChange={(e) => setFormData({...formData, activo: e.target.checked})}
                  className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 border-gray-300 rounded"
                />
                <label htmlFor="activo" className="ml-2 block text-sm text-gray-900">
                  Especialista activo
                </label>
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-4 rounded-lg transition-colors"
                >
                  {editingEspecialista ? 'Actualizar' : 'Crear'}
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

export default Especialistas
