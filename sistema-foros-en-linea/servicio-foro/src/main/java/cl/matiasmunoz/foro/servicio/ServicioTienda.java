package cl.matiasmunoz.foro.servicio;

import cl.matiasmunoz.comun.ExcepcionNegocio;
import cl.matiasmunoz.foro.dto.DatosTienda.Compra;
import cl.matiasmunoz.foro.modelo.*;
import cl.matiasmunoz.foro.repositorio.*;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
@Transactional
public class ServicioTienda {
    private final RepositorioProductos productos;
    private final RepositorioPedidos pedidos;

    public ServicioTienda(RepositorioProductos productos, RepositorioPedidos pedidos) {
        this.productos = productos;
        this.pedidos = pedidos;
    }

    @Transactional(readOnly = true)
    public List<Producto> catalogo() {
        return productos.findAll(Sort.by("id"));
    }

    public Pedido comprar(Compra datos, Long usuarioId) {
        var producto = productos.findById(datos.productoId())
                .orElseThrow(() -> new ExcepcionNegocio(HttpStatus.NOT_FOUND, "Producto inexistente"));
        var pedido = new Pedido();
        pedido.setUsuarioId(usuarioId);
        pedido.setProductoId(producto.getId());
        pedido.setProductoNombre(producto.getNombre());
        pedido.setCantidad(datos.cantidad());
        pedido.setTotal(Math.multiplyExact(producto.getPrecio(), datos.cantidad()));
        pedido.setEstado("PAGADO");
        pedido.setFecha(LocalDateTime.now(ZoneOffset.UTC));
        return pedidos.saveAndFlush(pedido);
    }

    @Transactional(readOnly = true)
    public List<Pedido> propios(Long usuarioId) {
        return pedidos.findByUsuarioIdOrderByIdDesc(usuarioId);
    }

    @Transactional(readOnly = true)
    public List<Pedido> todos() {
        return pedidos.findAll(Sort.by(Sort.Direction.DESC, "id"));
    }

    public Pedido entregar(Long id) {
        var pedido = pedidos.findById(id)
                .orElseThrow(() -> new ExcepcionNegocio(HttpStatus.NOT_FOUND, "Pedido inexistente"));
        pedido.setEstado("ENTREGADO");
        return pedidos.saveAndFlush(pedido);
    }
}
