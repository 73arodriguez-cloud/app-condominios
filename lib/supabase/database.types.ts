export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      actividades: {
        Row: {
          actualizado_en: string
          condominio_id: string
          creado_en: string
          creado_por: string | null
          descripcion: string | null
          estado: Database["public"]["Enums"]["estado_actividad"]
          fecha: string
          id: string
          orden: number
          periodo_id: string
          seccion_id: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          condominio_id: string
          creado_en?: string
          creado_por?: string | null
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["estado_actividad"]
          fecha: string
          id?: string
          orden?: number
          periodo_id: string
          seccion_id: string
          titulo: string
        }
        Update: {
          actualizado_en?: string
          condominio_id?: string
          creado_en?: string
          creado_por?: string | null
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["estado_actividad"]
          fecha?: string
          id?: string
          orden?: number
          periodo_id?: string
          seccion_id?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "actividades_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "actividades_periodo_fk"
            columns: ["periodo_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id", "condominio_id"]
          },
          {
            foreignKeyName: "actividades_periodo_fk"
            columns: ["periodo_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "periodos_estado"
            referencedColumns: ["id", "condominio_id"]
          },
          {
            foreignKeyName: "actividades_seccion_fk"
            columns: ["seccion_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "secciones_actividad"
            referencedColumns: ["id", "condominio_id"]
          },
        ]
      }
      actividades_finanzas: {
        Row: {
          actividad_id: string
          actualizado_en: string
          condominio_id: string
          monto_informativo: number | null
          movimiento_id: string | null
        }
        ComputedFields: never
        Insert: {
          actividad_id: string
          actualizado_en?: string
          condominio_id: string
          monto_informativo?: number | null
          movimiento_id?: string | null
        }
        Update: {
          actividad_id?: string
          actualizado_en?: string
          condominio_id?: string
          monto_informativo?: number | null
          movimiento_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "actividades_finanzas_actividad_fk"
            columns: ["actividad_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "actividades"
            referencedColumns: ["id", "condominio_id"]
          },
          {
            foreignKeyName: "actividades_finanzas_movimiento_fk"
            columns: ["movimiento_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "movimientos"
            referencedColumns: ["id", "condominio_id"]
          },
        ]
      }
      auditoria: {
        Row: {
          accion: string
          antes: Json | null
          condominio_id: string | null
          creado_en: string
          despues: Json | null
          id: string
          motivo: string | null
          registro_id: string | null
          tabla: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          accion: string
          antes?: Json | null
          condominio_id?: string | null
          creado_en?: string
          despues?: Json | null
          id?: string
          motivo?: string | null
          registro_id?: string | null
          tabla: string
          usuario_id?: string | null
        }
        Update: {
          accion?: string
          antes?: Json | null
          condominio_id?: string | null
          creado_en?: string
          despues?: Json | null
          id?: string
          motivo?: string | null
          registro_id?: string | null
          tabla?: string
          usuario_id?: string | null
        }
        Relationships: []
      }
      comprobantes: {
        Row: {
          condominio_id: string
          creado_en: string
          id: string
          movimiento_id: string
          nombre_archivo: string | null
          storage_path: string
          subido_por: string | null
          tamano_bytes: number | null
          tipo: Database["public"]["Enums"]["tipo_comprobante"]
          tipo_contenido: string | null
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          creado_en?: string
          id?: string
          movimiento_id: string
          nombre_archivo?: string | null
          storage_path: string
          subido_por?: string | null
          tamano_bytes?: number | null
          tipo?: Database["public"]["Enums"]["tipo_comprobante"]
          tipo_contenido?: string | null
        }
        Update: {
          condominio_id?: string
          creado_en?: string
          id?: string
          movimiento_id?: string
          nombre_archivo?: string | null
          storage_path?: string
          subido_por?: string | null
          tamano_bytes?: number | null
          tipo?: Database["public"]["Enums"]["tipo_comprobante"]
          tipo_contenido?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comprobantes_movimiento_fk"
            columns: ["movimiento_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "movimientos"
            referencedColumns: ["id", "condominio_id"]
          },
        ]
      }
      conceptos_ingreso: {
        Row: {
          activo: boolean
          condominio_id: string
          creado_en: string
          id: string
          nombre: string
          orden: number
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          condominio_id: string
          creado_en?: string
          id?: string
          nombre: string
          orden?: number
        }
        Update: {
          activo?: boolean
          condominio_id?: string
          creado_en?: string
          id?: string
          nombre?: string
          orden?: number
        }
        Relationships: [
          {
            foreignKeyName: "conceptos_ingreso_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominios"
            referencedColumns: ["id"]
          },
        ]
      }
      condominios: {
        Row: {
          anio_inicio: number | null
          color: string
          creado_en: string
          id: string
          logo_path: string | null
          mes_inicio: number | null
          nombre: string
          umbral_alerta: number
        }
        ComputedFields: never
        Insert: {
          anio_inicio?: number | null
          color?: string
          creado_en?: string
          id?: string
          logo_path?: string | null
          mes_inicio?: number | null
          nombre: string
          umbral_alerta?: number
        }
        Update: {
          anio_inicio?: number | null
          color?: string
          creado_en?: string
          id?: string
          logo_path?: string | null
          mes_inicio?: number | null
          nombre?: string
          umbral_alerta?: number
        }
        Relationships: []
      }
      cuentas_egreso: {
        Row: {
          activo: boolean
          condominio_id: string
          creado_en: string
          frecuencia: Database["public"]["Enums"]["frecuencia"]
          id: string
          nombre: string
          orden: number
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          condominio_id: string
          creado_en?: string
          frecuencia?: Database["public"]["Enums"]["frecuencia"]
          id?: string
          nombre: string
          orden?: number
        }
        Update: {
          activo?: boolean
          condominio_id?: string
          creado_en?: string
          frecuencia?: Database["public"]["Enums"]["frecuencia"]
          id?: string
          nombre?: string
          orden?: number
        }
        Relationships: [
          {
            foreignKeyName: "cuentas_egreso_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominios"
            referencedColumns: ["id"]
          },
        ]
      }
      evidencias: {
        Row: {
          actividad_id: string
          condominio_id: string
          creado_en: string
          id: string
          nombre_archivo: string | null
          orden: number
          pie: string | null
          storage_path: string
          subido_por: string | null
          tamano_bytes: number | null
          tipo: Database["public"]["Enums"]["tipo_evidencia"]
          tipo_contenido: string | null
        }
        ComputedFields: never
        Insert: {
          actividad_id: string
          condominio_id: string
          creado_en?: string
          id?: string
          nombre_archivo?: string | null
          orden?: number
          pie?: string | null
          storage_path: string
          subido_por?: string | null
          tamano_bytes?: number | null
          tipo?: Database["public"]["Enums"]["tipo_evidencia"]
          tipo_contenido?: string | null
        }
        Update: {
          actividad_id?: string
          condominio_id?: string
          creado_en?: string
          id?: string
          nombre_archivo?: string | null
          orden?: number
          pie?: string | null
          storage_path?: string
          subido_por?: string | null
          tamano_bytes?: number | null
          tipo?: Database["public"]["Enums"]["tipo_evidencia"]
          tipo_contenido?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evidencias_actividad_fk"
            columns: ["actividad_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "actividades"
            referencedColumns: ["id", "condominio_id"]
          },
        ]
      }
      membresias: {
        Row: {
          activo: boolean
          condominio_id: string
          creado_en: string
          id: string
          rol: Database["public"]["Enums"]["rol"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          condominio_id: string
          creado_en?: string
          id?: string
          rol: Database["public"]["Enums"]["rol"]
          user_id: string
        }
        Update: {
          activo?: boolean
          condominio_id?: string
          creado_en?: string
          id?: string
          rol?: Database["public"]["Enums"]["rol"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membresias_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominios"
            referencedColumns: ["id"]
          },
        ]
      }
      movimientos: {
        Row: {
          actualizado_en: string
          concepto_ingreso_id: string | null
          condominio_id: string
          creado_en: string
          creado_por: string | null
          cuenta_egreso_id: string | null
          descripcion: string
          fecha: string
          huella: string | null
          id: string
          importacion_id: string | null
          justificacion_sin_comprobante: string | null
          monto: number
          notas: string | null
          origen: Database["public"]["Enums"]["origen_movimiento"]
          periodo_id: string
          proveedor: string | null
          referencia: string | null
          revisado_duplicado: boolean
          tipo: Database["public"]["Enums"]["tipo_movimiento"]
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          concepto_ingreso_id?: string | null
          condominio_id: string
          creado_en?: string
          creado_por?: string | null
          cuenta_egreso_id?: string | null
          descripcion: string
          fecha: string
          huella?: string | null
          id?: string
          importacion_id?: string | null
          justificacion_sin_comprobante?: string | null
          monto: number
          notas?: string | null
          origen?: Database["public"]["Enums"]["origen_movimiento"]
          periodo_id: string
          proveedor?: string | null
          referencia?: string | null
          revisado_duplicado?: boolean
          tipo: Database["public"]["Enums"]["tipo_movimiento"]
          unidad?: string | null
        }
        Update: {
          actualizado_en?: string
          concepto_ingreso_id?: string | null
          condominio_id?: string
          creado_en?: string
          creado_por?: string | null
          cuenta_egreso_id?: string | null
          descripcion?: string
          fecha?: string
          huella?: string | null
          id?: string
          importacion_id?: string | null
          justificacion_sin_comprobante?: string | null
          monto?: number
          notas?: string | null
          origen?: Database["public"]["Enums"]["origen_movimiento"]
          periodo_id?: string
          proveedor?: string | null
          referencia?: string | null
          revisado_duplicado?: boolean
          tipo?: Database["public"]["Enums"]["tipo_movimiento"]
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_concepto_fk"
            columns: ["concepto_ingreso_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "conceptos_ingreso"
            referencedColumns: ["id", "condominio_id"]
          },
          {
            foreignKeyName: "movimientos_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_cuenta_fk"
            columns: ["cuenta_egreso_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "cuentas_egreso"
            referencedColumns: ["id", "condominio_id"]
          },
          {
            foreignKeyName: "movimientos_periodo_fk"
            columns: ["periodo_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id", "condominio_id"]
          },
          {
            foreignKeyName: "movimientos_periodo_fk"
            columns: ["periodo_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "periodos_estado"
            referencedColumns: ["id", "condominio_id"]
          },
        ]
      }
      perfiles: {
        Row: {
          correo: string | null
          creado_en: string
          id: string
          nombre: string
          telefono: string | null
        }
        ComputedFields: never
        Insert: {
          correo?: string | null
          creado_en?: string
          id: string
          nombre?: string
          telefono?: string | null
        }
        Update: {
          correo?: string | null
          creado_en?: string
          id?: string
          nombre?: string
          telefono?: string | null
        }
        Relationships: []
      }
      periodos: {
        Row: {
          actualizado_en: string
          anio: number
          cerrado_en: string | null
          cerrado_por: string | null
          condominio_id: string
          creado_en: string
          estado: Database["public"]["Enums"]["estado_periodo"]
          id: string
          mes: number
          saldo_banco_cierre: number | null
          saldo_inicial: number
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          anio: number
          cerrado_en?: string | null
          cerrado_por?: string | null
          condominio_id: string
          creado_en?: string
          estado?: Database["public"]["Enums"]["estado_periodo"]
          id?: string
          mes: number
          saldo_banco_cierre?: number | null
          saldo_inicial?: number
        }
        Update: {
          actualizado_en?: string
          anio?: number
          cerrado_en?: string | null
          cerrado_por?: string | null
          condominio_id?: string
          creado_en?: string
          estado?: Database["public"]["Enums"]["estado_periodo"]
          id?: string
          mes?: number
          saldo_banco_cierre?: number | null
          saldo_inicial?: number
        }
        Relationships: [
          {
            foreignKeyName: "periodos_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominios"
            referencedColumns: ["id"]
          },
        ]
      }
      reportes: {
        Row: {
          condominio_id: string
          generado_en: string
          generado_por: string | null
          id: string
          periodo_id: string
          storage_path: string
          tipo: Database["public"]["Enums"]["tipo_reporte"]
          version: number
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          generado_en?: string
          generado_por?: string | null
          id?: string
          periodo_id: string
          storage_path: string
          tipo: Database["public"]["Enums"]["tipo_reporte"]
          version: number
        }
        Update: {
          condominio_id?: string
          generado_en?: string
          generado_por?: string | null
          id?: string
          periodo_id?: string
          storage_path?: string
          tipo?: Database["public"]["Enums"]["tipo_reporte"]
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "reportes_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reportes_periodo_fk"
            columns: ["periodo_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id", "condominio_id"]
          },
          {
            foreignKeyName: "reportes_periodo_fk"
            columns: ["periodo_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "periodos_estado"
            referencedColumns: ["id", "condominio_id"]
          },
        ]
      }
      secciones_actividad: {
        Row: {
          activo: boolean
          condominio_id: string
          creado_en: string
          id: string
          nombre: string
          orden: number
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          condominio_id: string
          creado_en?: string
          id?: string
          nombre: string
          orden?: number
        }
        Update: {
          activo?: boolean
          condominio_id?: string
          creado_en?: string
          id?: string
          nombre?: string
          orden?: number
        }
        Relationships: [
          {
            foreignKeyName: "secciones_actividad_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominios"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      periodos_estado: {
        Row: {
          anio: number | null
          condominio_id: string | null
          estado: Database["public"]["Enums"]["estado_periodo"] | null
          id: string | null
          mes: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "periodos_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominios"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      agregar_miembro: {
        Args: {
          p_condominio: string
          p_correo: string
          p_rol: Database["public"]["Enums"]["rol"]
        }
        Returns: string
      }
      cambiar_estado_periodo: {
        Args: {
          p_motivo?: string
          p_nuevo_estado: Database["public"]["Enums"]["estado_periodo"]
          p_periodo: string
        }
        Returns: {
          actualizado_en: string
          anio: number
          cerrado_en: string | null
          cerrado_por: string | null
          condominio_id: string
          creado_en: string
          estado: Database["public"]["Enums"]["estado_periodo"]
          id: string
          mes: number
          saldo_banco_cierre: number | null
          saldo_inicial: number
        }
        SetofOptions: {
          from: "*"
          to: "periodos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cargar_catalogos_por_defecto: {
        Args: { p_condominio: string }
        Returns: undefined
      }
      comparte_condominio: { Args: { p_usuario: string }; Returns: boolean }
      crear_condominio: {
        Args: { p_administrador?: string; p_color?: string; p_nombre: string }
        Returns: string
      }
      es_servidor: { Args: Record<PropertyKey, never>; Returns: boolean }
      mi_rol: {
        Args: { p_condominio: string }
        Returns: Database["public"]["Enums"]["rol"]
      }
      mis_condominios: {
        Args: { roles?: Database["public"]["Enums"]["rol"][] }
        Returns: string[]
      }
      periodo_abierto: { Args: { p_periodo: string }; Returns: boolean }
      periodo_de_fila: {
        Args: { p_fila: Json; p_tabla: string }
        Returns: string
      }
      periodo_editable: {
        Args: {
          p_periodo: string
          p_roles: Database["public"]["Enums"]["rol"][]
        }
        Returns: boolean
      }
      periodo_publicado: { Args: { p_periodo: string }; Returns: boolean }
      periodo_vecino: {
        Args: {
          p_anio: number
          p_condominio: string
          p_desplazamiento: number
          p_mes: number
        }
        Returns: string
      }
      puede_borrar_actividad: {
        Args: { p_actividad: string }
        Returns: boolean
      }
      puede_capturar_movimiento: {
        Args: { p_condominio: string; p_movimiento: string }
        Returns: boolean
      }
      puede_editar_actividad: {
        Args: { p_actividad: string; p_condominio: string }
        Returns: boolean
      }
      puede_gestionar_actividad: {
        Args: { p_actividad: string; p_condominio: string }
        Returns: boolean
      }
      puede_ver_actividad: {
        Args: { p_actividad: string; p_condominio: string }
        Returns: boolean
      }
      puede_ver_movimiento: {
        Args: { p_condominio: string; p_movimiento: string }
        Returns: boolean
      }
      puede_ver_reportes: {
        Args: { p_condominio: string; p_periodo: string }
        Returns: boolean
      }
      resumen_periodo: {
        Args: { p_periodo: string }
        Returns: {
          diferencia: number
          egresos: number
          egresos_sin_comprobante: number
          ingresos: number
          periodo_id: string
          saldo_banco_cierre: number
          saldo_final: number
          saldo_inicial: number
          sin_clasificar: number
        }[]
      }
      revisar_periodo_modificable: {
        Args: { p_periodo: string }
        Returns: undefined
      }
      saldo_final_periodo: { Args: { p_periodo: string }; Returns: number }
      siguiente_version_reporte: {
        Args: {
          p_periodo: string
          p_tipo: Database["public"]["Enums"]["tipo_reporte"]
        }
        Returns: number
      }
      tiene_rol: {
        Args: {
          p_condominio: string
          roles: Database["public"]["Enums"]["rol"][]
        }
        Returns: boolean
      }
      uuid_seguro: { Args: { p_texto: string }; Returns: string }
    }
    Enums: {
      estado_actividad: "borrador" | "lista"
      estado_periodo: "abierto" | "en_revision" | "cerrado"
      frecuencia: "mensual" | "bimestral" | "eventual"
      origen_movimiento: "manual" | "importado"
      rol: "administrador" | "capturista" | "actividades" | "comite"
      tipo_comprobante: "factura" | "recibo" | "otro"
      tipo_evidencia: "foto" | "documento"
      tipo_movimiento: "ingreso" | "egreso"
      tipo_reporte: "finanzas" | "actividades"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      estado_actividad: ["borrador", "lista"],
      estado_periodo: ["abierto", "en_revision", "cerrado"],
      frecuencia: ["mensual", "bimestral", "eventual"],
      origen_movimiento: ["manual", "importado"],
      rol: ["administrador", "capturista", "actividades", "comite"],
      tipo_comprobante: ["factura", "recibo", "otro"],
      tipo_evidencia: ["foto", "documento"],
      tipo_movimiento: ["ingreso", "egreso"],
      tipo_reporte: ["finanzas", "actividades"],
    },
  },
} as const
