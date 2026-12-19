export interface Producto {
  id: number; nombre: string; descripcion: string; precio: number;
}
export interface Pedido {
  id: number; usuarioId: number; productoId: number; productoNombre: string;
  cantidad: number; total: number; estado: 'PAGADO' | 'ENTREGADO'; fecha: string;
}

export type Rol = 'USUARIO' | 'MODERADOR' | 'ADMINISTRADOR';

export interface Cuenta {
  id: number;
  nombre: string;
  correo: string;
  rol: Rol;
}

export interface Categoria {
  id: number;
  nombre: string;
  descripcion: string;
}

export interface Tema {
  id: number;
  titulo: string;
  contenido: string;
  categoriaId: number;
  categoria: string;
  autorId: number;
  autorNombre: string;
  fechaCreacion: string;
  cantidadComentarios: number;
}

export interface PaginaTemas {
  contenido: Tema[];
  pagina: number;
  totalElementos: number;
  totalPaginas: number;
}

export interface Comentario {
  id: number;
  temaId: number;
  contenido: string;
  autorId: number;
  autorNombre: string;
  fechaCreacion: string;
}

export type TipoContenido = 'Tema' | 'Comentario';

export interface ContenidoModerable {
  id: number;
  temaId: number | null;
  texto: string;
  autor: string;
  oculto: boolean;
}

export interface Decision {
  id: number;
  tipo: 'TEMA' | 'COMENTARIO';
  contenidoId: number;
  oculto: boolean;
  motivo: string;
  fecha: string;
}

export interface ContenidoTema {
  categoriaId: number;
  titulo: string;
  contenido: string;
}

const estilos = new Map([
  ['Programación', { simbolo: '</>', color: 'violeta' }],
  ['Bases de datos', { simbolo: '▤', color: 'verde' }],
  ['Desarrollo web', { simbolo: '□', color: 'azul' }],
  ['Ciberseguridad', { simbolo: '◇', color: 'ambar' }],
  ['Inteligencia artificial', { simbolo: '✳', color: 'rosa' }],
]);

export function estiloCategoria(nombre: string) {
  return estilos.get(nombre) ?? { simbolo: '□', color: 'azul' };
}

export function fechaUtc(fecha: string) {
  return /Z$|[+-]\d{2}:\d{2}$/.test(fecha) ? fecha : fecha + 'Z';
}
