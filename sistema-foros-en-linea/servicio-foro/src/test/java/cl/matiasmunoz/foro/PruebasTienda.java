package cl.matiasmunoz.foro;

import cl.matiasmunoz.foro.modelo.Producto;
import cl.matiasmunoz.foro.repositorio.RepositorioProductos;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.annotation.Transactional;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("pruebas")
@Transactional
class PruebasTienda {
    @Autowired MockMvc cliente;
    @Autowired RepositorioProductos productos;

    @BeforeEach void datos() {
        for (long id=1; id<=5; id++) {
            var producto = new Producto();
            producto.setId(id); producto.setNombre("Producto "+id);
            producto.setDescripcion("Accesorio académico"); producto.setPrecio(1000);
            productos.saveAndFlush(producto);
        }
    }

    private RequestPostProcessor sesion(String id, String rol) {
        return jwt().jwt(datos -> datos.subject(id).claim("rol", rol))
                .authorities(new SimpleGrantedAuthority("ROLE_" + rol));
    }

    private String compra = "{\"productoId\":1,\"cantidad\":2}";

    @Test void catalogoPublico() throws Exception {
        cliente.perform(get("/api/tienda/productos")).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(5));
    }

    @Test void autenticarYValidarCompra() throws Exception {
        cliente.perform(post("/api/tienda/pedidos").contentType(MediaType.APPLICATION_JSON).content(compra))
            .andExpect(status().isUnauthorized());
        cliente.perform(post("/api/tienda/pedidos").with(sesion("3","USUARIO"))
            .contentType(MediaType.APPLICATION_JSON).content("{\"productoId\":1,\"cantidad\":0}"))
            .andExpect(status().isBadRequest());
        cliente.perform(post("/api/tienda/pedidos").with(sesion("3","USUARIO"))
            .contentType(MediaType.APPLICATION_JSON).content("{\"productoId\":99,\"cantidad\":1}"))
            .andExpect(status().isNotFound());
    }

    @Test void compraPrivacidadYEntrega() throws Exception {
        var resultado = cliente.perform(post("/api/tienda/pedidos").with(sesion("3","USUARIO"))
            .contentType(MediaType.APPLICATION_JSON).content(compra))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.total").value(2000))
            .andExpect(jsonPath("$.estado").value("PAGADO")).andReturn();
        var id = new com.fasterxml.jackson.databind.ObjectMapper().readTree(resultado.getResponse().getContentAsString()).get("id").asLong();
        cliente.perform(get("/api/tienda/pedidos").with(sesion("3","USUARIO")))
            .andExpect(jsonPath("$.length()").value(1));
        cliente.perform(get("/api/tienda/pedidos").with(sesion("4","USUARIO")))
            .andExpect(jsonPath("$.length()").value(0));
        cliente.perform(get("/api/tienda/administracion/pedidos").with(sesion("3","USUARIO")))
            .andExpect(status().isForbidden());
        cliente.perform(get("/api/tienda/administracion/pedidos").with(sesion("1","ADMINISTRADOR")))
            .andExpect(jsonPath("$.length()").value(1));
        cliente.perform(put("/api/tienda/administracion/pedidos/"+id+"/entregar").with(sesion("3","USUARIO")))
            .andExpect(status().isForbidden());
        cliente.perform(put("/api/tienda/administracion/pedidos/"+id+"/entregar").with(sesion("1","ADMINISTRADOR")))
            .andExpect(jsonPath("$.estado").value("ENTREGADO"));
        cliente.perform(put("/api/tienda/administracion/pedidos/99999/entregar").with(sesion("1","ADMINISTRADOR")))
            .andExpect(status().isNotFound());
    }
}
