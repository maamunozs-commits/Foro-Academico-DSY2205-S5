package cl.matiasmunoz.moderacion;

import cl.matiasmunoz.comun.DatosModeracion.Solicitud;
import cl.matiasmunoz.comun.ExcepcionNegocio;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.client.RestClient;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import static org.junit.jupiter.api.Assertions.*;

class PruebasModeracion {
    @Test void delegaOperacionesYTraduceErrores() throws Exception {
        var servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        servidor.createContext("/", intercambio -> {
            String ruta = intercambio.getRequestURI().getPath();
            int estado = ruta.endsWith("/999") ? 404 : ruta.endsWith("/998") ? 500 : 200;
            String json = intercambio.getRequestMethod().equals("PUT") ?
                "{\"contenidoId\":1,\"oculto\":true,\"motivo\":\"Normas\",\"administradorId\":1}" : "[]";
            byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
            intercambio.getResponseHeaders().set("Content-Type","application/json");
            intercambio.sendResponseHeaders(estado, bytes.length);
            intercambio.getResponseBody().write(bytes);
            intercambio.close();
        });
        servidor.start();
        var sesion = Jwt.withTokenValue("token").header("alg","HS256").subject("1").build();
        var foro = new ClienteForo(RestClient.builder(), "http://127.0.0.1:"+servidor.getAddress().getPort());
        var controlador = new ControladorModeracion(foro);
        var cambio = new Solicitud(true,"Normas");
        try {
            assertTrue(controlador.temas(0,sesion).isEmpty());
            assertTrue(controlador.comentarios(0,sesion).isEmpty());
            assertTrue(controlador.comentarios(1L,sesion).isEmpty());
            assertTrue(controlador.historial(sesion).isEmpty());
            assertTrue(controlador.tema(1L,cambio,sesion).oculto());
            assertTrue(controlador.comentario(1L,1L,cambio,sesion).oculto());
            assertEquals(404, assertThrows(ExcepcionNegocio.class, () -> controlador.tema(999L,cambio,sesion)).obtenerEstado().value());
            assertEquals(502, assertThrows(ExcepcionNegocio.class, () -> controlador.tema(998L,cambio,sesion)).obtenerEstado().value());
        } finally { servidor.stop(0); }
        assertEquals(502, assertThrows(ExcepcionNegocio.class, () -> controlador.temas(0,sesion)).obtenerEstado().value());
    }
}
