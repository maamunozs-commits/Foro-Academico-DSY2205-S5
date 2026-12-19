package cl.matiasmunoz.foro.controlador;

import cl.matiasmunoz.foro.dto.DatosTienda.Compra;
import cl.matiasmunoz.foro.modelo.*;
import cl.matiasmunoz.foro.servicio.ServicioTienda;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/tienda")
public class ControladorTienda {
    private final ServicioTienda servicio;
    public ControladorTienda(ServicioTienda servicio) { this.servicio = servicio; }

    @GetMapping("/productos")
    public List<Producto> catalogo() { return servicio.catalogo(); }

    @PostMapping("/pedidos")
    @ResponseStatus(HttpStatus.CREATED)
    public Pedido comprar(@Valid @RequestBody Compra datos, @AuthenticationPrincipal Jwt sesion) {
        return servicio.comprar(datos, Long.valueOf(sesion.getSubject()));
    }

    @GetMapping("/pedidos")
    public List<Pedido> propios(@AuthenticationPrincipal Jwt sesion) {
        return servicio.propios(Long.valueOf(sesion.getSubject()));
    }

    @GetMapping("/administracion/pedidos")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public List<Pedido> todos() { return servicio.todos(); }

    @PutMapping("/administracion/pedidos/{id}/entregar")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public Pedido entregar(@PathVariable Long id) { return servicio.entregar(id); }
}
