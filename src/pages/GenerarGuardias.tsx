
import React, { useState, useEffect } from 'react'
import { CalendarCheck, Download, RefreshCw, Calendar, Users, AlertTriangle, Clock, CheckCircle, Edit2, X, Save } from 'lucide-react'
import toast from 'react-hot-toast'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, parseISO, isWeekend, differenceInHours, addDays, getDay, startOfWeek, endOfWeek } from 'date-fns'
import { es } from 'date-fns/locale'
import { lumi } from '../lib/lumi'

interface Especialista {
  _id: string
  nombre: string
  apellidos?: string
  especialidad?: string
  activo?: boolean
  maxGuardiasMes?: number
}

interface Residente {
  _id: string
  nombre: string
  apellidos?: string
  anoResidencia?: number
  especialidadFormacion?: string
  activo?: boolean
  maxGuardiasMes?: number
}

interface Indisponibilidad {
  _id: string
  medicoId: string
  tipoMedico: 'especialista' | 'residente'
  fechaInicio: string
  fechaFin: string
  motivo: string
}

interface AsignacionEspecifica {
  _id: string
  medicoId: string
  tipoMedico: 'especialista' | 'residente'
  fecha: string
  tipoAsignacion: 'puntual' | 'manual' | 'estancia'
}

interface GuardiaGenerada {
  fecha: string
  especialistaId?: string
  especialistaNombre?: string
  residenteId?: string
  residenteNombre?: string
  tipoGuardia: 'normal' | 'estancia'
  observaciones?: string
  // Campos para estancia
  estanciaMedicoId?: string
  estanciaMedicoNombre?: string
  estanciaTipoMedico?: 'especialista' | 'residente'
  // 🚨 NUEVO: Campo para identificar asignación manual
  esManual?: boolean
  esManualResidente?: boolean
}

interface EstadisticaMedico {
  id: string
  nombre: string
  tipo: 'especialista' | 'residente'
  totalGuardias: number
  finesSemana: number
  diasSemana: number
}

const GenerarGuardias: React.FC = () => {
  const [loading, setLoading] = useState(false)
  const [generando, setGenerando] = useState(false)
  const [especialistas, setEspecialistas] = useState<Especialista[]>([])
  const [residentes, setResidentes] = useState<Residente[]>([])
  const [indisponibilidades, setIndisponibilidades] = useState<Indisponibilidad[]>([])
  const [asignaciones, setAsignaciones] = useState<AsignacionEspecifica[]>([])
  const [guardias, setGuardias] = useState<GuardiaGenerada[]>([])
  const [mesSeleccionado, setMesSeleccionado] = useState(format(new Date(), 'yyyy-MM'))
  const [editandoDia, setEditandoDia] = useState<string | null>(null)
  const [estadisticas, setEstadisticas] = useState({
    totalGuardias: 0,
    guardiasConEspecialista: 0,
    guardiasConResidente: 0,
    guardiasEstancia: 0
  })

  // Persistir guardias en localStorage
  const guardarGuardias = (guardias: GuardiaGenerada[], mes: string) => {
    localStorage.setItem(`guardias_${mes}`, JSON.stringify(guardias))
  }

  const cargarGuardias = (mes: string): GuardiaGenerada[] => {
    const guardiasPersistidas = localStorage.getItem(`guardias_${mes}`)
    return guardiasPersistidas ? JSON.parse(guardiasPersistidas) : []
  }

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    // Cargar guardias persistidas cuando cambia el mes
    const guardiasGuardadas = cargarGuardias(mesSeleccionado)
    if (guardiasGuardadas.length > 0) {
      setGuardias(guardiasGuardadas)
      calcularEstadisticas(guardiasGuardadas)
    } else {
      setGuardias([])
      setEstadisticas({
        totalGuardias: 0,
        guardiasConEspecialista: 0,
        guardiasConResidente: 0,
        guardiasEstancia: 0
      })
    }
  }, [mesSeleccionado])

  const fetchData = async () => {
    try {
      setLoading(true)
      
      const [especialistasRes, residentesRes, indisponibilidadesRes, asignacionesRes] = await Promise.allSettled([
        lumi.entities.especialistas.list(),
        lumi.entities.residentes.list(), 
        lumi.entities.indisponibilidades.list(),
        lumi.entities.asignaciones_especificas.list()
      ])
      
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
      
      if (indisponibilidadesRes.status === 'fulfilled') {
        setIndisponibilidades(indisponibilidadesRes.value?.list || [])
      } else {
        setIndisponibilidades([])
      }
      
      if (asignacionesRes.status === 'fulfilled') {
        setAsignaciones(asignacionesRes.value?.list || [])
      } else {
        setAsignaciones([])
      }
      
    } catch (error) {
      console.error('Error al cargar datos:', error)
      toast.error('Error al cargar datos del sistema')
    } finally {
      setLoading(false)
    }
  }

  // 🚨 VALIDACIÓN ESTRICTA DEFINITIVA: Un médico con indisponibilidad NO puede tener guardia
  const estaDisponible = (medicoId: string, tipoMedico: 'especialista' | 'residente', fecha: Date) => {
    try {
      // Normalizar fecha de consulta (solo día, mes, año)
      const fechaConsulta = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
      
      // Buscar indisponibilidades para este médico
      const indisponibilidadesDelMedico = indisponibilidades.filter(indis => 
        indis.medicoId === medicoId && indis.tipoMedico === tipoMedico
      )
      
      if (indisponibilidadesDelMedico.length === 0) {
        return true // No tiene indisponibilidades
      }
      
      // Verificar si la fecha está dentro de algún período de indisponibilidad
      for (const indis of indisponibilidadesDelMedico) {
        try {
          const fechaInicio = new Date(indis.fechaInicio)
          const fechaFin = new Date(indis.fechaFin)
          
          // Normalizar fechas de indisponibilidad (solo día, mes, año)
          const inicioNormalizado = new Date(fechaInicio.getFullYear(), fechaInicio.getMonth(), fechaInicio.getDate())
          const finNormalizado = new Date(fechaFin.getFullYear(), fechaFin.getMonth(), fechaFin.getDate())
          
          // 🚨 CRÍTICO: Si la fecha está dentro del período de indisponibilidad, NO está disponible
          if (fechaConsulta >= inicioNormalizado && fechaConsulta <= finNormalizado) {
            console.log(`🚫 MÉDICO ${medicoId} NO DISPONIBLE el ${format(fecha, 'dd/MM/yyyy')} - Indisponibilidad: ${format(inicioNormalizado, 'dd/MM/yyyy')} - ${format(finNormalizado, 'dd/MM/yyyy')}`)
            return false
          }
        } catch (error) {
          console.error('Error al procesar indisponibilidad:', indis, error)
          // En caso de error, por seguridad asumimos que NO está disponible
          return false
        }
      }
      
      return true // No hay conflictos con indisponibilidades
    } catch (error) {
      console.error('Error en validación de disponibilidad:', error)
      // En caso de error, por seguridad asumimos que NO está disponible
      return false
    }
  }

  const getAsignacionEspecifica = (fecha: Date) => {
    try {
      return asignaciones.filter(asig => {
        try {
          const fechaAsignacion = new Date(asig.fecha)
          const fechaComparar = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
          const fechaAsigNormalizada = new Date(fechaAsignacion.getFullYear(), fechaAsignacion.getMonth(), fechaAsignacion.getDate())
          return fechaComparar.getTime() === fechaAsigNormalizada.getTime()
        } catch {
          return false
        }
      })
    } catch (error) {
      console.warn('Error al obtener asignaciones específicas:', error)
      return []
    }
  }

  const getNombreCompleto = (medico: Especialista | Residente) => {
    const apellidos = medico.apellidos ? ` ${medico.apellidos}` : ''
    return `${medico.nombre}${apellidos}`
  }

  // 🚨 RESTRICCIÓN DE 72 HORAS MEJORADA: Verificar si un médico puede hacer guardia
  const puedeHacerGuardia = (medicoId: string, tipoMedico: 'especialista' | 'residente', fecha: Date, guardiasExistentes: GuardiaGenerada[]) => {
    try {
      const guardiasDelMedico = guardiasExistentes.filter(g => 
        (tipoMedico === 'especialista' && g.especialistaId === medicoId) ||
        (tipoMedico === 'residente' && g.residenteId === medicoId)
      )

      for (const guardia of guardiasDelMedico) {
        try {
          const fechaGuardia = new Date(guardia.fecha)
          const horasDiferencia = Math.abs(differenceInHours(fecha, fechaGuardia))
          
          // 🚨 CRÍTICO: No puede hacer guardia si hay menos de 72 horas de diferencia
          if (horasDiferencia < 72) {
            console.log(`⏰ MÉDICO ${medicoId} NO puede hacer guardia el ${format(fecha, 'dd/MM/yyyy')} - Última guardia: ${format(fechaGuardia, 'dd/MM/yyyy')} (${horasDiferencia}h de diferencia)`)
            return false
          }
        } catch (error) {
          console.error('Error al procesar fecha de guardia:', guardia, error)
        }
      }
      
      return true
    } catch (error) {
      console.error('Error en validación de 72 horas:', error)
      return true // En caso de error, permitir la asignación
    }
  }

  // 🚨 FUNCIÓN CRÍTICA: Obtener médicos que NO deben entrar en distribución automática
  const getMedicosExcluidosDeDistribucion = () => {
    const medicosExcluidos = new Set<string>()
    
    asignaciones.forEach(asig => {
      // 🚨 CRÍTICO: MANUAL = excluir completamente de distribución automática
      // 🚨 CRÍTICO: ESTANCIA = excluir completamente de distribución automática (solo estancia)
      if (asig.tipoAsignacion === 'manual' || asig.tipoAsignacion === 'estancia') {
        medicosExcluidos.add(`${asig.tipoMedico}_${asig.medicoId}`)
        console.log(`🚫 EXCLUIDO DE DISTRIBUCIÓN: ${asig.tipoMedico} ${asig.medicoId} (${asig.tipoAsignacion})`)
      }
    })
    
    return medicosExcluidos
  }

  // Verificar si el día es fin de semana (sábado=6 o domingo=0)
  const esFinDeSemana = (fecha: Date) => {
    const dia = fecha.getDay()
    return dia === 0 || dia === 6 // 0 = domingo, 6 = sábado
  }

  // Verificar si hay estancia en un día específico
  const hayEstanciaEnDia = (fecha: Date) => {
    const asignacionesDelDia = getAsignacionEspecifica(fecha)
    return asignacionesDelDia.some(asig => asig.tipoAsignacion === 'estancia')
  }

  // 🚨 NUEVA FUNCIÓN: Contar guardias actuales de un médico (incluyendo asignaciones específicas)
  const contarGuardiasActuales = (medicoId: string, tipoMedico: 'especialista' | 'residente', guardiasExistentes: GuardiaGenerada[], diasDelMes: Date[]) => {
    // Contar guardias ya generadas
    const guardiasGeneradas = guardiasExistentes.filter(g => 
      (tipoMedico === 'especialista' && g.especialistaId === medicoId) ||
      (tipoMedico === 'residente' && g.residenteId === medicoId)
    ).length

    // 🚨 CORRECCIÓN: Solo contar asignaciones PUNTUALES para médicos en rotación
    // Las asignaciones MANUALES y ESTANCIA no cuentan para rotación automática
    const asignacionesDelMes = asignaciones.filter(asig => {
      if (asig.medicoId !== medicoId || asig.tipoMedico !== tipoMedico) return false
      
      // Solo contar asignaciones PUNTUALES para cálculo de rotación
      if (asig.tipoAsignacion !== 'puntual') return false
      
      try {
        const fechaAsignacion = new Date(asig.fecha)
        return diasDelMes.some(dia => isSameDay(dia, fechaAsignacion))
      } catch {
        return false
      }
    }).length

    return guardiasGeneradas + asignacionesDelMes
  }

  // 🚨 NUEVA FUNCIÓN: Verificar si un médico puede agregar más guardias respetando su máximo
  const puedeAgregarGuardia = (medicoId: string, tipoMedico: 'especialista' | 'residente', guardiasExistentes: GuardiaGenerada[], diasDelMes: Date[]) => {
    const medicos = tipoMedico === 'especialista' ? especialistas : residentes
    const medico = medicos.find(m => m._id === medicoId)
    
    if (!medico || !medico.maxGuardiasMes) return true
    
    // 🚨 CORRECCIÓN: Contar TODAS las guardias del médico (incluye puntuales, manuales, estancia)
    const guardiasGeneradas = guardiasExistentes.filter(g => 
      (tipoMedico === 'especialista' && g.especialistaId === medicoId) ||
      (tipoMedico === 'residente' && g.residenteId === medicoId)
    ).length

    // Contar TODAS las asignaciones específicas del mes
    const asignacionesDelMes = asignaciones.filter(asig => {
      if (asig.medicoId !== medicoId || asig.tipoMedico !== tipoMedico) return false
      
      try {
        const fechaAsignacion = new Date(asig.fecha)
        return diasDelMes.some(dia => isSameDay(dia, fechaAsignacion))
      } catch {
        return false
      }
    }).length

    const guardiasActuales = guardiasGeneradas + asignacionesDelMes
    
    console.log(`🔍 MÉDICO ${medico.nombre}: ${guardiasActuales} guardias actuales, máximo: ${medico.maxGuardiasMes}`)
    
    return guardiasActuales < medico.maxGuardiasMes
  }

  // Algoritmo de distribución equitativa con restricción de 72 horas y máximo mensual
  const distribuirGuardiasEquitativamente = (
    medicosDisponibles: any[],
    diasDelMes: Date[],
    medicosExcluidos: Set<string>,
    tipo: 'especialista' | 'residente'
  ) => {
    const asignaciones = new Map<string, Date[]>()
    const contadorFinesSemana = new Map<string, number>()
    const guardiasGeneradas: GuardiaGenerada[] = []
    
    // Inicializar contadores
    medicosDisponibles.forEach(medico => {
      asignaciones.set(medico._id, [])
      contadorFinesSemana.set(medico._id, 0)
    })

    // Para residentes, filtrar días que NO tienen estancia
    let diasParaDistribuir = diasDelMes
    if (tipo === 'residente') {
      diasParaDistribuir = diasDelMes.filter(dia => !hayEstanciaEnDia(dia))
    }

    // Separar días de semana y fines de semana para distribución equitativa
    const diasSemana = diasParaDistribuir.filter(dia => !esFinDeSemana(dia))
    const finesSemana = diasParaDistribuir.filter(dia => esFinDeSemana(dia))

    // Función para asignar días de forma equitativa
    const asignarDias = (dias: Date[], prioridad: 'finSemana' | 'diaSemana') => {
      // Aleatorizar días para generar esquemas diferentes cada vez
      const diasShuffled = [...dias].sort(() => Math.random() - 0.5)
      
      diasShuffled.forEach(dia => {
        // 🚨 FILTRADO ESTRICTO: Solo médicos realmente disponibles
        const disponibles = medicosDisponibles.filter(medico => {
          // 1. No debe estar excluido por asignaciones específicas
          if (medicosExcluidos.has(`${tipo}_${medico._id}`)) {
            return false
          }
          
          // 2. 🚨 CRÍTICO: Verificar indisponibilidad PRIMERO
          if (!estaDisponible(medico._id, tipo, dia)) {
            return false
          }
          
          // 3. Verificar restricción de 72 horas
          if (!puedeHacerGuardia(medico._id, tipo, dia, guardiasGeneradas)) {
            return false
          }
          
          // 4. 🚨 CRÍTICO: Verificar máximo mensual ESTRICTO
          if (!puedeAgregarGuardia(medico._id, tipo, guardiasGeneradas, diasDelMes)) {
            return false
          }
          
          return true
        })

        if (disponibles.length === 0) {
          console.warn(`⚠️ No hay ${tipo}s disponibles para el ${format(dia, 'dd/MM/yyyy')}`)
          return
        }

        // Ordenar por menos guardias asignadas, luego por menos fines de semana
        disponibles.sort((a, b) => {
          const guardiasA = asignaciones.get(a._id)?.length || 0
          const guardiasB = asignaciones.get(b._id)?.length || 0
          
          if (guardiasA !== guardiasB) return guardiasA - guardiasB
          
          if (prioridad === 'finSemana') {
            const finesA = contadorFinesSemana.get(a._id) || 0
            const finesB = contadorFinesSemana.get(b._id) || 0
            return finesA - finesB
          }
          
          return 0
        })

        const medicoSeleccionado = disponibles[0]
        asignaciones.get(medicoSeleccionado._id)?.push(dia)
        
        // Crear guardia temporal para verificación de 72 horas
        const guardiaTemp: GuardiaGenerada = {
          fecha: dia.toISOString(),
          tipoGuardia: 'normal'
        }
        
        if (tipo === 'especialista') {
          guardiaTemp.especialistaId = medicoSeleccionado._id
          guardiaTemp.especialistaNombre = getNombreCompleto(medicoSeleccionado)
        } else {
          guardiaTemp.residenteId = medicoSeleccionado._id
          guardiaTemp.residenteNombre = getNombreCompleto(medicoSeleccionado)
        }
        
        guardiasGeneradas.push(guardiaTemp)
        
        if (esFinDeSemana(dia)) {
          contadorFinesSemana.set(medicoSeleccionado._id, 
            (contadorFinesSemana.get(medicoSeleccionado._id) || 0) + 1)
        }
      })
    }

    // Primero asignar fines de semana (más críticos para distribución equitativa)
    asignarDias(finesSemana, 'finSemana')
    
    // Luego asignar días de semana
    asignarDias(diasSemana, 'diaSemana')

    return asignaciones
  }

  // 🚨 NUEVA FUNCIÓN: Verificar si una asignación es manual
  const esAsignacionManual = (medicoId: string, tipoMedico: 'especialista' | 'residente', fecha: Date) => {
    const asignacionesDelDia = getAsignacionEspecifica(fecha)
    return asignacionesDelDia.some(asig => 
      asig.medicoId === medicoId && 
      asig.tipoMedico === tipoMedico && 
      asig.tipoAsignacion === 'manual'
    )
  }

  const generarGuardias = async () => {
    if (especialistas.length === 0) {
      toast.error('Necesitas al menos un especialista activo para generar guardias')
      return
    }

    try {
      setGenerando(true)
      
      const [year, month] = mesSeleccionado.split('-').map(Number)
      const fechaInicio = startOfMonth(new Date(year, month - 1))
      const fechaFin = endOfMonth(new Date(year, month - 1))
      const diasDelMes = eachDayOfInterval({ start: fechaInicio, end: fechaFin })
      
      const guardiasGeneradas: GuardiaGenerada[] = []
      
      // 🚨 LÓGICA CORREGIDA: Separar médicos por tipo de asignación
      const medicosExcluidosDeDistribucion = getMedicosExcluidosDeDistribucion()

      // 🚨 CORRECCIÓN: Solo excluir médicos con asignaciones MANUALES y ESTANCIA de distribución automática
      const especialistasParaDistribucion = especialistas.filter(esp => 
        !medicosExcluidosDeDistribucion.has(`especialista_${esp._id}`)
      )
      const residentesParaDistribucion = residentes.filter(res => 
        !medicosExcluidosDeDistribucion.has(`residente_${res._id}`)
      )

      console.log(`🔍 DISTRIBUCIÓN AUTOMÁTICA:`)
      console.log(`- Especialistas disponibles: ${especialistasParaDistribucion.length}`)
      console.log(`- Residentes disponibles: ${residentesParaDistribucion.length}`)
      console.log(`- Médicos excluidos (MANUAL + ESTANCIA): ${medicosExcluidosDeDistribucion.size}`)

      // Distribuir guardias equitativamente SOLO para médicos SIN asignaciones manuales/estancia
      const asignacionesEspecialistas = distribuirGuardiasEquitativamente(
        especialistasParaDistribucion, 
        diasDelMes, 
        medicosExcluidosDeDistribucion, 
        'especialista'
      )
      
      const asignacionesResidentes = distribuirGuardiasEquitativamente(
        residentesParaDistribucion, 
        diasDelMes, 
        medicosExcluidosDeDistribucion, 
        'residente'
      )

      let guardiasConEspecialista = 0
      let guardiasConResidente = 0
      let guardiasEstancia = 0

      for (const dia of diasDelMes) {
        const asignacionesDelDia = getAsignacionEspecifica(dia)
        
        // 🚨 NUEVA LÓGICA: SEPARAR ESPECIALISTAS COMPLETAMENTE
        let especialistaPrincipal: Especialista | undefined  // Para guardia normal
        let especialistaEstancia: Especialista | undefined   // Para estancia (SEPARADO)
        let residenteAsignado: Residente | undefined
        let residenteEstancia: Residente | undefined
        
        let tipoGuardia: 'normal' | 'estancia' = 'normal'
        let observaciones = 'Guardia generada automáticamente'
        let hayEstancia = false
        
        // 🚨 NUEVO: Flags para identificar asignaciones manuales
        let especialistaEsManual = false
        let residenteEsManual = false

        console.log(`\n📅 PROCESANDO DÍA: ${format(dia, 'dd/MM/yyyy')}`)
        console.log(`Asignaciones específicas encontradas: ${asignacionesDelDia.length}`)
        
        // 🚨 PASO 1: PROCESAR TODAS LAS ASIGNACIONES ESPECÍFICAS
        for (const asignacion of asignacionesDelDia) {
          console.log(`  📋 Asignación: ${asignacion.tipoAsignacion} - ${asignacion.tipoMedico} ${asignacion.medicoId}`)
          
          if (asignacion.tipoAsignacion === 'estancia') {
            hayEstancia = true
            tipoGuardia = 'estancia'
            
            if (asignacion.tipoMedico === 'especialista') {
              const especialista = especialistas.find(e => e._id === asignacion.medicoId)
              if (especialista && estaDisponible(especialista._id, 'especialista', dia)) {
                especialistaEstancia = especialista
                console.log(`    ✅ ESTANCIA ESPECIALISTA: ${getNombreCompleto(especialista)}`)
              } else {
                console.warn(`    🚫 Especialista de estancia ${asignacion.medicoId} NO disponible`)
              }
            } else {
              const residente = residentes.find(r => r._id === asignacion.medicoId)
              if (residente && estaDisponible(residente._id, 'residente', dia)) {
                residenteEstancia = residente
                console.log(`    ✅ ESTANCIA RESIDENTE: ${getNombreCompleto(residente)}`)
              } else {
                console.warn(`    🚫 Residente de estancia ${asignacion.medicoId} NO disponible`)
              }
            }
          } 
          else if (asignacion.tipoAsignacion === 'puntual' || asignacion.tipoAsignacion === 'manual') {
            if (asignacion.tipoMedico === 'especialista') {
              const especialista = especialistas.find(e => e._id === asignacion.medicoId)
              if (especialista && estaDisponible(especialista._id, 'especialista', dia)) {
                // 🚨 CRÍTICO: Este es el especialista PRINCIPAL (no de estancia)
                especialistaPrincipal = especialista
                especialistaEsManual = asignacion.tipoAsignacion === 'manual'
                console.log(`    ✅ ${asignacion.tipoAsignacion.toUpperCase()} ESPECIALISTA PRINCIPAL: ${getNombreCompleto(especialista)}`)
              } else {
                console.warn(`    🚫 Especialista ${asignacion.tipoAsignacion} ${asignacion.medicoId} NO disponible`)
              }
            } else {
              const residente = residentes.find(r => r._id === asignacion.medicoId)
              if (residente && estaDisponible(residente._id, 'residente', dia)) {
                residenteAsignado = residente
                residenteEsManual = asignacion.tipoAsignacion === 'manual'
                console.log(`    ✅ ${asignacion.tipoAsignacion.toUpperCase()} RESIDENTE: ${getNombreCompleto(residente)}`)
              } else {
                console.warn(`    🚫 Residente ${asignacion.tipoAsignacion} ${asignacion.medicoId} NO disponible`)
              }
            }
          }
        }

        // 🚨 PASO 2: ASIGNAR ESPECIALISTA PRINCIPAL SI NO HAY UNO
        if (!especialistaPrincipal) {
          console.log(`  🔍 Buscando especialista principal automático...`)
          // Buscar especialista asignado automáticamente
          for (const [especialistaId, diasAsignados] of asignacionesEspecialistas) {
            if (diasAsignados.some(d => isSameDay(d, dia))) {
              const especialista = especialistas.find(e => e._id === especialistaId)
              if (especialista && estaDisponible(especialista._id, 'especialista', dia)) {
                if (puedeAgregarGuardia(especialista._id, 'especialista', guardiasGeneradas, diasDelMes)) {
                  especialistaPrincipal = especialista
                  console.log(`    ✅ AUTOMÁTICO ESPECIALISTA PRINCIPAL: ${getNombreCompleto(especialista)}`)
                  break
                }
              }
            }
          }
        }

        // 🚨 PASO 3: FORZAR ESPECIALISTA PRINCIPAL SI ES NECESARIO
        if (!especialistaPrincipal) {
          console.log(`  ⚠️ NO hay especialista principal, buscando cualquiera disponible...`)
          const especialistaDisponible = especialistas.find(esp => {
            // 🚨 IMPORTANTE: NO excluir el especialista de estancia, puede haber dos especialistas
            if (!estaDisponible(esp._id, 'especialista', dia)) return false
            return puedeAgregarGuardia(esp._id, 'especialista', guardiasGeneradas, diasDelMes)
          })

          if (especialistaDisponible) {
            especialistaPrincipal = especialistaDisponible
            console.log(`    ✅ FORZADO ESPECIALISTA PRINCIPAL: ${getNombreCompleto(especialistaDisponible)}`)
          } else {
            console.error(`    🚨 NO se pudo asignar especialista principal para el ${format(dia, 'dd/MM/yyyy')}`)
            toast.error(`No se pudo asignar especialista para el ${format(dia, 'dd/MM/yyyy')}`)
          }
        }

        // 🚨 PASO 4: ASIGNAR RESIDENTE SI NO HAY ESTANCIA DE RESIDENTE
        if (!residenteAsignado && !residenteEstancia) {
          console.log(`  🔍 Buscando residente automático (no hay estancia de residente)...`)
          for (const [residenteId, diasAsignados] of asignacionesResidentes) {
            if (diasAsignados.some(d => isSameDay(d, dia))) {
              const residente = residentes.find(r => r._id === residenteId)
              if (residente && estaDisponible(residente._id, 'residente', dia)) {
                if (puedeAgregarGuardia(residente._id, 'residente', guardiasGeneradas, diasDelMes)) {
                  residenteAsignado = residente
                  console.log(`    ✅ AUTOMÁTICO RESIDENTE: ${getNombreCompleto(residente)}`)
                  break
                }
              }
            }
          }
        }

        // 🚨 PASO 5: CREAR GUARDIA CON LÓGICA CORRECTA
        const guardia: GuardiaGenerada = {
          fecha: dia.toISOString(),
          tipoGuardia,
          observaciones: hayEstancia ? 'Guardia con estancia' : 'Guardia normal'
        }

        // Asignar especialista principal
        if (especialistaPrincipal) {
          guardia.especialistaId = especialistaPrincipal._id
          guardia.especialistaNombre = getNombreCompleto(especialistaPrincipal)
          guardia.esManual = especialistaEsManual  // 🚨 NUEVO: Marcar si es manual
          guardiasConEspecialista++
          console.log(`  ✅ ESPECIALISTA PRINCIPAL FINAL: ${guardia.especialistaNombre} ${especialistaEsManual ? '(MANUAL)' : ''}`)
        }

        // Asignar residente (solo si no hay estancia de residente)
        if (residenteAsignado && !residenteEstancia) {
          guardia.residenteId = residenteAsignado._id
          guardia.residenteNombre = getNombreCompleto(residenteAsignado)
          guardia.esManualResidente = residenteEsManual  // 🚨 NUEVO: Marcar si es manual
          guardiasConResidente++
          console.log(`  ✅ RESIDENTE FINAL: ${guardia.residenteNombre} ${residenteEsManual ? '(MANUAL)' : ''}`)
        }

        // 🚨 PASO 6: AGREGAR INFORMACIÓN DE ESTANCIA (SEPARADA)
        if (hayEstancia) {
          if (especialistaEstancia) {
            guardia.estanciaMedicoId = especialistaEstancia._id
            guardia.estanciaMedicoNombre = getNombreCompleto(especialistaEstancia)
            guardia.estanciaTipoMedico = 'especialista'
            console.log(`  ✅ ESTANCIA ESPECIALISTA FINAL: ${guardia.estanciaMedicoNombre}`)
          } else if (residenteEstancia) {
            guardia.estanciaMedicoId = residenteEstancia._id
            guardia.estanciaMedicoNombre = getNombreCompleto(residenteEstancia)
            guardia.estanciaTipoMedico = 'residente'
            console.log(`  ✅ ESTANCIA RESIDENTE FINAL: ${guardia.estanciaMedicoNombre}`)
          }
          guardiasEstancia++
        }

        console.log(`  📋 GUARDIA CREADA:`)
        console.log(`    - Especialista Principal: ${guardia.especialistaNombre || 'NO'} ${guardia.esManual ? '(MANUAL)' : ''}`)
        console.log(`    - Residente: ${guardia.residenteNombre || 'NO'} ${guardia.esManualResidente ? '(MANUAL)' : ''}`)
        console.log(`    - Estancia: ${guardia.estanciaMedicoNombre || 'NO'} (${guardia.estanciaTipoMedico || 'N/A'})`)
        console.log(`    - Observaciones: ${guardia.observaciones}`)

        guardiasGeneradas.push(guardia)
      }

      console.log(`\n🎯 RESUMEN FINAL:`)
      console.log(`- Total guardias: ${guardiasGeneradas.length}`)
      console.log(`- Con especialista: ${guardiasConEspecialista}`)
      console.log(`- Con residente: ${guardiasConResidente}`)
      console.log(`- Con estancia: ${guardiasEstancia}`)

      setGuardias(guardiasGeneradas)
      calcularEstadisticas(guardiasGeneradas)
      
      // Persistir guardias
      guardarGuardias(guardiasGeneradas, mesSeleccionado)

      toast.success(`✅ ${guardiasGeneradas.length} guardias generadas para ${format(fechaInicio, 'MMMM yyyy', { locale: es })}`)
      
    } catch (error) {
      console.error('Error al generar guardias:', error)
      toast.error('Error al generar guardias')
    } finally {
      setGenerando(false)
    }
  }

  const calcularEstadisticas = (guardiasActuales: GuardiaGenerada[]) => {
    let guardiasConEspecialista = 0
    let guardiasConResidente = 0
    let guardiasEstancia = 0

    guardiasActuales.forEach(g => {
      if (g.especialistaId) guardiasConEspecialista++
      if (g.residenteId) guardiasConResidente++
      if (g.tipoGuardia === 'estancia') guardiasEstancia++
    })

    setEstadisticas({
      totalGuardias: guardiasActuales.length,
      guardiasConEspecialista,
      guardiasConResidente,
      guardiasEstancia
    })
  }

  const calcularEstadisticasDetalladas = (): EstadisticaMedico[] => {
    const estadisticas: EstadisticaMedico[] = []
    
    // Especialistas
    especialistas.forEach(esp => {
      const guardiasEsp = guardias.filter(g => g.especialistaId === esp._id)
      const finesSemana = guardiasEsp.filter(g => esFinDeSemana(parseISO(g.fecha))).length
      
      estadisticas.push({
        id: esp._id,
        nombre: getNombreCompleto(esp),
        tipo: 'especialista',
        totalGuardias: guardiasEsp.length,
        finesSemana,
        diasSemana: guardiasEsp.length - finesSemana
      })
    })
    
    // Residentes
    residentes.forEach(res => {
      const guardiasRes = guardias.filter(g => g.residenteId === res._id)
      const finesSemana = guardiasRes.filter(g => esFinDeSemana(parseISO(g.fecha))).length
      
      estadisticas.push({
        id: res._id,
        nombre: getNombreCompleto(res),
        tipo: 'residente',
        totalGuardias: guardiasRes.length,
        finesSemana,
        diasSemana: guardiasRes.length - finesSemana
      })
    })
    
    return estadisticas.filter(est => est.totalGuardias > 0)
  }

  const editarGuardia = (fecha: string, tipo: 'especialista' | 'residente', nuevoMedicoId: string) => {
    const guardiasActualizadas = guardias.map(guardia => {
      if (guardia.fecha === fecha) {
        const guardiaActualizada = { ...guardia }
        
        if (tipo === 'especialista') {
          if (nuevoMedicoId === '') {
            // Quitar especialista
            delete guardiaActualizada.especialistaId
            delete guardiaActualizada.especialistaNombre
            delete guardiaActualizada.esManual
          } else {
            const especialista = especialistas.find(e => e._id === nuevoMedicoId)
            if (especialista) {
              guardiaActualizada.especialistaId = especialista._id
              guardiaActualizada.especialistaNombre = getNombreCompleto(especialista)
              // Al editar manualmente, no es asignación manual automática
              delete guardiaActualizada.esManual
            }
          }
        } else {
          if (nuevoMedicoId === '') {
            // Quitar residente
            delete guardiaActualizada.residenteId
            delete guardiaActualizada.residenteNombre
            delete guardiaActualizada.esManualResidente
          } else {
            const residente = residentes.find(r => r._id === nuevoMedicoId)
            if (residente) {
              guardiaActualizada.residenteId = residente._id
              guardiaActualizada.residenteNombre = getNombreCompleto(residente)
              // Al editar manualmente, no es asignación manual automática
              delete guardiaActualizada.esManualResidente
            }
          }
        }
        
        return guardiaActualizada
      }
      return guardia
    })
    
    setGuardias(guardiasActualizadas)
    calcularEstadisticas(guardiasActualizadas) // Actualizar estadísticas tras edición manual
    guardarGuardias(guardiasActualizadas, mesSeleccionado)
    setEditandoDia(null)
    toast.success('Guardia actualizada correctamente')
  }

  const generarPDF = () => {
    try {
      const contenido = document.getElementById('calendario-guardias')
      if (!contenido) {
        toast.error('No se encontró el calendario para generar PDF')
        return
      }

      const [year, month] = mesSeleccionado.split('-').map(Number)
      const titulo = `Guardias ${format(new Date(year, month - 1), 'MMMM yyyy', { locale: es })}`

      const ventanaImpresion = window.open('', '_blank')
      if (!ventanaImpresion) {
        toast.error('No se pudo abrir la ventana para generar PDF')
        return
      }

      // Capturar el HTML del calendario con estilos optimizados para una sola hoja
      const calendarioHTML = contenido.innerHTML

      ventanaImpresion.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>${titulo}</title>
          <style>
            @page { 
              size: landscape; 
              margin: 0.3in; 
            }
            body { 
              font-family: Arial, sans-serif; 
              margin: 0; 
              font-size: 10px; 
              background: white;
            }
            .header { 
              text-align: center; 
              margin-bottom: 8px; 
              border-bottom: 1px solid #333;
              padding-bottom: 3px;
            }
            .header h1 {
              margin: 0;
              color: #333;
              font-size: 14px;
            }
            .header p {
              margin: 1px 0 0 0;
              color: #666;
              font-size: 9px;
            }
            
            /* Estilos del calendario optimizados para una sola hoja */
            .grid { 
              display: grid; 
            }
            .grid-cols-7 { 
              grid-template-columns: repeat(7, 1fr); 
            }
            .gap-2 { 
              gap: 3px; 
            }
            .border { 
              border: 1px solid #ddd; 
            }
            .rounded-lg { 
              border-radius: 3px; 
            }
            .p-2 { 
              padding: 3px; 
            }
            .p-6 { 
              padding: 6px; 
            }
            .mb-4 { 
              margin-bottom: 6px; 
            }
            .min-h-24 { 
              min-height: 55px;
              max-height: 55px;
              overflow: hidden;
            }
            
            /* Días de la semana */
            .text-center { 
              text-align: center; 
            }
            .font-medium { 
              font-weight: 500; 
            }
            .text-gray-500 { 
              color: #6b7280; 
            }
            .py-2 { 
              padding-top: 3px; 
              padding-bottom: 3px; 
            }
            
            /* Contenido de los días */
            .text-sm { 
              font-size: 8px; 
            }
            .text-gray-900 { 
              color: #111827; 
            }
            .space-y-1 > * + * { 
              margin-top: 1px; 
            }
            
            /* Médicos - 🚨 CAMBIO: Azul celeste para MANUAL */
            .bg-emerald-100 { 
              background-color: #d1fae5; 
            }
            .text-emerald-800 { 
              color: #065f46; 
            }
            .bg-sky-100 { 
              background-color: #e0f2fe; 
            }
            .text-sky-800 { 
              color: #075985; 
            }
            .bg-purple-100 { 
              background-color: #f3e8ff; 
            }
            .text-purple-800 { 
              color: #581c87; 
            }
            .bg-orange-100 { 
              background-color: #fed7aa; 
            }
            .text-orange-800 { 
              color: #9a3412; 
            }
            .px-1 { 
              padding-left: 2px; 
              padding-right: 2px; 
            }
            .py-0\\.5 { 
              padding-top: 1px; 
              padding-bottom: 1px; 
            }
            .rounded { 
              border-radius: 2px; 
            }
            .truncate { 
              overflow: hidden; 
              text-overflow: ellipsis; 
              white-space: nowrap; 
            }
            
            /* Leyenda optimizada */
            .legend { 
              margin-top: 6px; 
              padding: 4px; 
              background-color: #f9fafb; 
              border: 1px solid #e5e7eb; 
              border-radius: 3px; 
            }
            .legend h3 { 
              margin: 0 0 3px 0; 
              font-size: 9px; 
              font-weight: 600; 
            }
            .legend-items { 
              display: flex; 
              flex-wrap: wrap; 
              gap: 6px; 
            }
            .legend-item { 
              display: flex; 
              align-items: center; 
              gap: 2px; 
              font-size: 7px;
            }
            .legend-color { 
              width: 7px; 
              height: 7px; 
              border-radius: 1px; 
              border: 1px solid #d1d5db; 
            }
            
            /* Fin de semana */
            .text-blue-600 { 
              color: #2563eb; 
            }
            
            /* Título del calendario - OCULTO */
            .calendario-titulo {
              display: none !important;
            }
            
            /* Responsive para impresión */
            @media print {
              body { font-size: 9px; }
              .header h1 { font-size: 12px; }
              .header p { font-size: 8px; }
              .min-h-24 { min-height: 50px; max-height: 50px; }
              .text-sm { font-size: 7px; }
              .legend-item { font-size: 6px; }
              .legend h3 { font-size: 8px; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${titulo}</h1>
            <p>Hospital - Sistema de Guardias Médicas</p>
          </div>
          
          ${calendarioHTML}
          
          <div class="legend">
            <h3>Leyenda del Calendario</h3>
            <div class="legend-items">
              <div class="legend-item">
                <div class="legend-color bg-emerald-100"></div>
                <span>Especialista Principal</span>
              </div>
              <div class="legend-item">
                <div class="legend-color bg-sky-100"></div>
                <span>Especialista MANUAL</span>
              </div>
              <div class="legend-item">
                <div class="legend-color bg-purple-100"></div>
                <span>Residente</span>
              </div>
              <div class="legend-item">
                <div class="legend-color bg-orange-100"></div>
                <span>Estancia (Especialista o Residente)</span>
              </div>
              <div class="legend-item">
                <span class="text-blue-600 font-medium">FS</span>
                <span>Fin de Semana (Sábado y Domingo)</span>
              </div>
            </div>
          </div>
        </body>
        </html>
      `)

      ventanaImpresion.document.close()
      
      // Esperar a que se cargue y luego imprimir
      setTimeout(() => {
        ventanaImpresion.focus()
        ventanaImpresion.print()
      }, 500)

      toast.success('PDF del calendario generado correctamente')
    } catch (error) {
      console.error('Error al generar PDF:', error)
      toast.error('Error al generar PDF del calendario')
    }
  }

  const getDiasCalendario = () => {
    if (guardias.length === 0) return []
    
    try {
      const [year, month] = mesSeleccionado.split('-').map(Number)
      const fechaInicio = startOfMonth(new Date(year, month - 1))
      const fechaFin = endOfMonth(new Date(year, month - 1))
      
      // Obtener el primer día de la semana que contiene el primer día del mes
      const inicioCalendario = startOfWeek(fechaInicio, { weekStartsOn: 1 }) // Lunes = 1
      
      // Obtener el último día de la semana que contiene el último día del mes
      const finCalendario = endOfWeek(fechaFin, { weekStartsOn: 1 })
      
      // Generar todos los días del calendario (incluyendo días de meses anteriores/posteriores)
      const diasCalendario = eachDayOfInterval({ start: inicioCalendario, end: finCalendario })
      
      return diasCalendario.map(dia => {
        const esDiaDelMes = dia >= fechaInicio && dia <= fechaFin
        const guardia = esDiaDelMes ? guardias.find(g => {
          try {
            return isSameDay(parseISO(g.fecha), dia)
          } catch {
            return false
          }
        }) : undefined
        
        return { 
          dia, 
          guardia, 
          esDiaDelMes,
          esFinDeSemana: esFinDeSemana(dia)
        }
      })
    } catch (error) {
      console.error('Error al obtener días del calendario:', error)
      return []
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        <span className="ml-3 text-gray-600">Cargando datos del sistema...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <CalendarCheck className="h-8 w-8 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Generar Guardias</h1>
            <p className="text-gray-600">Creación automática del calendario de guardias</p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
          <div className="flex items-center space-x-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mes y Año
              </label>
              <input
                type="month"
                value={mesSeleccionado}
                onChange={(e) => setMesSeleccionado(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
            
            <div className="flex items-center space-x-2 pt-6">
              <button
                onClick={generarGuardias}
                disabled={generando}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
              >
                {generando ? (
                  <RefreshCw className="h-5 w-5 animate-spin" />
                ) : (
                  <CalendarCheck className="h-5 w-5" />
                )}
                <span>{generando ? 'Generando...' : 'Generar Guardias'}</span>
              </button>
              
              {guardias.length > 0 && (
                <button
                  onClick={generarPDF}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
                >
                  <Download className="h-5 w-5" />
                  <span>Generar PDF</span>
                </button>
              )}
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div className="flex items-center space-x-2">
              <Users className="h-4 w-4 text-emerald-600" />
              <span className="text-gray-600">Especialistas: {especialistas.length}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Users className="h-4 w-4 text-purple-600" />
              <span className="text-gray-600">Residentes: {residentes.length}</span>
            </div>
            {guardias.length > 0 && (
              <>
                <div className="flex items-center space-x-2">
                  <Calendar className="h-4 w-4 text-indigo-600" />
                  <span className="text-gray-600">Total: {estadisticas.totalGuardias}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <span className="text-gray-600">Estancia: {estadisticas.guardiasEstancia}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Warnings */}
      {especialistas.length === 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="h-5 w-5 text-yellow-600" />
            <span className="text-yellow-800 font-medium">Sin especialistas disponibles</span>
          </div>
          <p className="text-yellow-700 mt-1">
            Necesitas al menos un especialista activo para generar guardias.
          </p>
        </div>
      )}

      {/* Estadísticas de generación */}
      {guardias.length > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center space-x-2 mb-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            <span className="text-green-800 font-medium">Guardias generadas exitosamente</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-green-700">
            <div>Total: {estadisticas.totalGuardias} días</div>
            <div>Con especialista: {estadisticas.guardiasConEspecialista}</div>
            <div>Con residente: {estadisticas.guardiasConResidente}</div>
            <div>Estancia: {estadisticas.guardiasEstancia}</div>
          </div>
        </div>
      )}

      {/* Calendar */}
      {guardias.length > 0 && (
        <div id="calendario-guardias" className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {/* 🚨 TÍTULO OCULTO EN PDF CON CLASE ESPECIAL */}
          <div className="p-6 border-b border-gray-200 calendario-titulo">
            <h2 className="text-xl font-semibold text-gray-900">
              Calendario de Guardias - {(() => {
                const [year, month] = mesSeleccionado.split('-').map(Number)
                return format(new Date(year, month - 1), 'MMMM yyyy', { locale: es })
              })()}
            </h2>
          </div>
          
          <div className="p-6">
            <div className="grid grid-cols-7 gap-2 mb-4">
              {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(dia => (
                <div key={dia} className="text-center font-medium text-gray-500 py-2">
                  {dia}
                </div>
              ))}
            </div>
            
            <div className="grid grid-cols-7 gap-2">
              {getDiasCalendario().map(({ dia, guardia, esDiaDelMes, esFinDeSemana }, index) => (
                <div key={index} className={`min-h-24 border rounded-lg p-2 relative ${
                  esDiaDelMes ? 'border-gray-200 bg-white' : 'border-gray-100 bg-gray-50'
                }`}>
                  <div className={`text-sm font-medium mb-1 ${
                    esDiaDelMes ? 'text-gray-900' : 'text-gray-400'
                  }`}>
                    {format(dia, 'd')}
                    {esDiaDelMes && esFinDeSemana && (
                      <span className="ml-1 text-xs text-blue-600">FS</span>
                    )}
                  </div>
                  
                  {esDiaDelMes && guardia && (
                    <div className="space-y-1">
                      {guardia.especialistaNombre && (
                        <div 
                          className={`text-xs px-1 py-0.5 rounded cursor-pointer transition-colors ${
                            guardia.esManual 
                              ? 'bg-sky-100 text-sky-800 hover:bg-sky-200' 
                              : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          }`}
                          onClick={() => setEditandoDia(`${guardia.fecha}_especialista`)}
                        >
                          <div className="font-medium">ESP</div>
                          <div className="truncate" title={guardia.especialistaNombre}>
                            {guardia.especialistaNombre.split(' ').slice(0, 2).join(' ')}
                          </div>
                        </div>
                      )}
                      
                      {guardia.residenteNombre && (
                        <div 
                          className={`text-xs px-1 py-0.5 rounded cursor-pointer transition-colors ${
                            guardia.esManualResidente 
                              ? 'bg-sky-100 text-sky-800 hover:bg-sky-200' 
                              : 'bg-purple-100 text-purple-800 hover:bg-purple-200'
                          }`}
                          onClick={() => setEditandoDia(`${guardia.fecha}_residente`)}
                        >
                          <div className="font-medium">RES</div>
                          <div className="truncate" title={guardia.residenteNombre}>
                            {guardia.residenteNombre.split(' ').slice(0, 2).join(' ')}
                          </div>
                        </div>
                      )}
                      
                      {/* 🚨 MOSTRAR MÉDICO DE ESTANCIA SEPARADAMENTE */}
                      {guardia.tipoGuardia === 'estancia' && guardia.estanciaMedicoNombre && (
                        <div className="text-xs bg-orange-100 text-orange-800 px-1 py-0.5 rounded">
                          <div className="font-medium">EST</div>
                          <div className="truncate" title={`${guardia.estanciaTipoMedico}: ${guardia.estanciaMedicoNombre}`}>
                            {guardia.estanciaMedicoNombre.split(' ').slice(0, 2).join(' ')}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          
          {/* Legend */}
          <div className="p-6 border-t border-gray-200 bg-gray-50">
            <h3 className="text-sm font-medium text-gray-900 mb-2">Leyenda</h3>
            <div className="flex flex-wrap gap-4 text-xs">
              <div className="flex items-center space-x-1">
                <div className="w-3 h-3 bg-emerald-100 border border-emerald-200 rounded"></div>
                <span>Especialista Principal (clic para editar)</span>
              </div>
              <div className="flex items-center space-x-1">
                <div className="w-3 h-3 bg-sky-100 border border-sky-200 rounded"></div>
                <span>Especialista MANUAL (clic para editar)</span>
              </div>
              <div className="flex items-center space-x-1">
                <div className="w-3 h-3 bg-purple-100 border border-purple-200 rounded"></div>
                <span>Residente (clic para editar)</span>
              </div>
              <div className="flex items-center space-x-1">
                <div className="w-3 h-3 bg-orange-100 border border-orange-200 rounded"></div>
                <span>Estancia (médico de estancia separado)</span>
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-blue-600 font-medium">FS</span>
                <span>Fin de Semana (Sábado y Domingo)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tabla de distribución */}
      {guardias.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-xl font-semibold text-gray-900">Distribución de Guardias</h2>
          </div>
          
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
                    Total Guardias
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Días Semana
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Fines de Semana
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Máximo Permitido
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {calcularEstadisticasDetalladas().map((estadistica) => {
                  const medicos = estadistica.tipo === 'especialista' ? especialistas : residentes
                  const medico = medicos.find(m => m._id === estadistica.id)
                  const maxPermitido = medico?.maxGuardiasMes || null
                  const excedeMaximo = maxPermitido && estadistica.totalGuardias > maxPermitido
                  
                  return (
                    <tr key={`${estadistica.tipo}_${estadistica.id}`} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {estadistica.nombre}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          estadistica.tipo === 'especialista' 
                            ? 'bg-emerald-100 text-emerald-800' 
                            : 'bg-purple-100 text-purple-800'
                        }`}>
                          {estadistica.tipo === 'especialista' ? 'Especialista' : 'Residente'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {estadistica.totalGuardias}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {estadistica.diasSemana}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {estadistica.finesSemana}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {maxPermitido || 'Sin límite'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {excedeMaximo ? (
                          <span className="px-2 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
                            Excede máximo
                          </span>
                        ) : maxPermitido ? (
                          <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                            Dentro del límite
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800">
                            Sin límite
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de edición */}
      {editandoDia && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Editar {editandoDia.includes('especialista') ? 'Especialista' : 'Residente'}
              </h3>
              <button
                onClick={() => setEditandoDia(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="space-y-3">
              {editandoDia.includes('especialista') ? (
                <>
                  <button
                    onClick={() => editarGuardia(editandoDia.split('_')[0], 'especialista', '')}
                    className="w-full text-left p-3 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                  >
                    <div className="font-medium text-red-900">Sin especialista</div>
                  </button>
                  {especialistas.map(esp => (
                    <button
                      key={esp._id}
                      onClick={() => editarGuardia(editandoDia.split('_')[0], 'especialista', esp._id)}
                      className="w-full text-left p-3 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
                    >
                      <div className="font-medium text-emerald-900">{getNombreCompleto(esp)}</div>
                      {esp.especialidad && (
                        <div className="text-sm text-emerald-600">{esp.especialidad}</div>
                      )}
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <button
                    onClick={() => editarGuardia(editandoDia.split('_')[0], 'residente', '')}
                    className="w-full text-left p-3 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                  >
                    <div className="font-medium text-red-900">Sin residente</div>
                  </button>
                  {residentes.map(res => (
                    <button
                      key={res._id}
                      onClick={() => editarGuardia(editandoDia.split('_')[0], 'residente', res._id)}
                      className="w-full text-left p-3 bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors"
                    >
                      <div className="font-medium text-purple-900">{getNombreCompleto(res)}</div>
                      {res.anoResidencia && (
                        <div className="text-sm text-purple-600">R{res.anoResidencia}</div>
                      )}
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default GenerarGuardias
