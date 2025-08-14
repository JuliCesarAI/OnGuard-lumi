
import React, { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, Search, UserCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { lumi } from '../lib/lumi'

interface Residente {
  _id: string
  nombre: string
  apellidos?: string
  anoResidencia?: number
  especialidadFormacion?: string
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

const Residentes: React.FC = () => {
  const [residentes, setResidentes] = useState<Residente[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingResidente, setEditingResidente] = useState<Residente | null>(null)
  const [formData, setFormData] = useState({
    nombre: '',
    apellidos: '',
    anoResidencia: 1,
    especialidadFormacion: '',
    telefono: '',
    email: '',
    activo: true,
    maxGuardiasMes: 8
  })

  useEffect(() => {
    fetchResidentes()
  }, [])

  const fetchResidentes = async () => {
    try {
      setLoading(true)
      const response = await lumi.entities.residentes.list()
      setResidentes(response?.list || [])
    } catch (error) {
      console.error('Error al cargar residentes:', error)
      toast.error('Error al cargar residentes')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const residenteData: any = {
        nombre: formData.nombre,
        creator: 'admin',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }

      // Solo agregar campos opcionales si tienen valor
      if (formData.apellidos.trim()) residenteData.apellidos = formData.apellidos
      if (formData.anoResidencia && formData.anoResidencia > 0) {
        residenteData.anoResidencia = Number(formData.anoResidencia)
      }
      if (formData.especialidadFormacion) residenteData.especialidadFormacion = formData.especialidadFormacion
      if (formData.telefono.trim()) residenteData.telefono = formData.telefono
      if (formData.email.trim()) residenteData.email = formData.email
      if (formData.activo !== undefined) residenteData.activo = formData.activo
      if (formData.maxGuardiasMes && formData.maxGuardiasMes > 0) {
        residenteData.maxGuardiasMes = Number(formData.maxGuardiasMes)
      }

      if (editingResidente) {
        await lumi.entities.residentes.update(editingResidente._id, {
          ...residenteData,
          updatedAt: new Date().toISOString()
        })
        toast.success('Residente actualizado correctamente')
      } else {
        await lumi.entities.residentes.create(residenteData)
        toast.success('Residente creado correctamente')
      }

      await fetchResidentes()
      handleCloseModal()
    } catch (error) {
      console.error('Error al guardar residente:', error)
      toast.error('Error al guardar residente')
    }
  }

  const handleEdit = (residente: Residente) => {
    setEditingResidente(residente)
    setFormData({
      nombre: residente.nombre,
      apellidos: residente.apellidos || '',
      anoResidencia: residente.anoResidencia || 1,
      especialidadFormacion: residente.especialidadFormacion || '',
      telefono: residente.telefono || '',
      email: residente.email || '',
      activo: residente.activo ?? true,
      maxGuardiasMes: residente.maxGuardiasMes || 8
    })
    setShowModal(true)
  }

  const handleDelete = async (id: string, nombre: string) => {
    if (confirm(`¿Estás seguro de eliminar al residente ${nombre}?`)) {
      try {
        await lumi.entities.residentes.delete(id)
        toast.success('Residente eliminado correctamente')
        await fetchResidentes()
      } catch (error) {
        console.error('Error al eliminar residente:', error)
        toast.error('Error al eliminar residente')
      }
    }
  }

  const handleCloseModal = () => {
    setShowModal(false)
    setEditingResidente(null)
    setFormData({
      nombre: '',
      apellidos: '',
      anoResidencia: 1,
      especialidadFormacion: '',
      telefono: '',
      email: '',
      activo: true,
      maxGuardiasMes: 8
    })
  }

  const filteredResidentes = residentes.filter(residente =>
    residente.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (residente.apellidos && residente.apellidos.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (residente.especialidadFormacion && residente.especialidadFormacion.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <UserCheck className="h-8 w-8 text-purple-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Residentes</h1>
            <p className="text-gray-600">Gestión de médicos residentes</p>
          </div>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
        >
          <Plus className="h-5 w-5" />
          <span>Añadir Residente</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar residentes..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
        />
      </div>

      {/* Residentes List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {residentes.length === 0 ? (
            <div className="text-center py-12">
              <UserCheck className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No hay residentes</h3>
              <p className="text-gray-500 mb-4">Comienza agregando tu primer residente</p>
              <button
                onClick={() => setShowModal(true)}
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg inline-flex items-center space-x-2"
              >
                <Plus className="h-5 w-5" />
                <span>Añadir Residente</span>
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
                      Año Residencia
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
                  {filteredResidentes.map((residente) => (
                    <tr key={residente._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {residente.nombre} {residente.apellidos || ''}
                          </div>
                          <div className="text-sm text-gray-500">{residente.email || '-'}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {residente.anoResidencia ? (
                          <span className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded-full">
                            R{residente.anoResidencia}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-sm">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {residente.especialidadFormacion ? (
                          <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                            {especialidades.find(e => e.value === residente.especialidadFormacion)?.label || residente.especialidadFormacion}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-sm">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {residente.telefono || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {residente.maxGuardiasMes || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          residente.activo !== false
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {residente.activo !== false ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleEdit(residente)}
                            className="text-blue-600 hover:text-blue-900 p-1"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(residente._id, `${residente.nombre} ${residente.apellidos || ''}`)}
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
              {editingResidente ? 'Editar Residente' : 'Añadir Residente'}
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
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="Nombre del residente"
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
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="Apellidos del residente"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Año de Residencia <span className="text-gray-400">(opcional)</span>
                </label>
                <select
                  value={formData.anoResidencia}
                  onChange={(e) => setFormData({...formData, anoResidencia: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                >
                  <option value="">Seleccionar año</option>
                  <option value={1}>R1 - Primer año</option>
                  <option value={2}>R2 - Segundo año</option>
                  <option value={3}>R3 - Tercer año</option>
                  <option value={4}>R4 - Cuarto año</option>
                  <option value={5}>R5 - Quinto año</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Especialidad en Formación <span className="text-gray-400">(opcional)</span>
                </label>
                <select
                  value={formData.especialidadFormacion}
                  onChange={(e) => setFormData({...formData, especialidadFormacion: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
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
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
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
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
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
                  max="12"
                  value={formData.maxGuardiasMes}
                  onChange={(e) => setFormData({...formData, maxGuardiasMes: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="Número de guardias"
                />
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="activo"
                  checked={formData.activo}
                  onChange={(e) => setFormData({...formData, activo: e.target.checked})}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                />
                <label htmlFor="activo" className="ml-2 block text-sm text-gray-900">
                  Residente activo
                </label>
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded-lg transition-colors"
                >
                  {editingResidente ? 'Actualizar' : 'Crear'}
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

export default Residentes
