package cl.matiasmunoz.usuarios.servicio;

import cl.matiasmunoz.comun.ExcepcionNegocio;
import cl.matiasmunoz.usuarios.dto.DatosUsuarios.ConfirmacionRecuperacion;
import cl.matiasmunoz.usuarios.repositorio.RepositorioUsuarios;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class RecuperacionCuenta {
    private final RepositorioUsuarios usuarios;
    private final JavaMailSender correo;
    private final String remitente;
    private final SecureRandom aleatorio = new SecureRandom();
    private final BCryptPasswordEncoder codificador = new BCryptPasswordEncoder();

    public RecuperacionCuenta(RepositorioUsuarios usuarios, JavaMailSender correo,
                             @Value("${seguridad.recuperacion.remitente}") String remitente) {
        this.usuarios = usuarios;
        this.correo = correo;
        this.remitente = remitente;
    }

    public void solicitar(String direccion) {
        var usuario = usuarios.bloquearPorCorreo(ServicioUsuarios.normalizarCorreo(direccion)).orElse(null);
        var ahora = LocalDateTime.now(ZoneOffset.UTC);
        if (usuario == null || (usuario.getRecuperacionEmitida() != null
                && usuario.getRecuperacionEmitida().plusMinutes(1).isAfter(ahora))) return;

        String codigo = String.format(Locale.ROOT, "%06d", aleatorio.nextInt(1_000_000));
        var mensaje = new SimpleMailMessage();
        mensaje.setFrom(remitente);
        mensaje.setTo(usuario.getCorreo());
        mensaje.setSubject("Foro Académico: recuperación de contraseña");
        mensaje.setText("Tu código de recuperación es " + codigo + ". Caduca en 10 minutos y puede usarse una vez.");
        try {
            correo.send(mensaje);
        } catch (MailException error) {
            throw new ExcepcionNegocio(HttpStatus.SERVICE_UNAVAILABLE, "El servicio de correo no está disponible");
        }
        usuario.setRecuperacionEmitida(ahora);
        usuario.setRecuperacionHash(codificador.encode(codigo));
        usuario.setRecuperacionIntentos(0);
    }

    public boolean confirmar(ConfirmacionRecuperacion solicitud) {
        ServicioUsuarios.validarContrasena(solicitud.contrasena());
        var usuario = usuarios.bloquearPorCorreo(ServicioUsuarios.normalizarCorreo(solicitud.correo())).orElse(null);
        if (usuario == null || usuario.getRecuperacionHash() == null
                || !usuario.getRecuperacionEmitida().plusMinutes(10).isAfter(LocalDateTime.now(ZoneOffset.UTC))) return false;

        if (!codificador.matches(solicitud.codigo(), usuario.getRecuperacionHash())) {
            usuario.setRecuperacionIntentos(usuario.getRecuperacionIntentos() + 1);
            if (usuario.getRecuperacionIntentos() >= 5) usuario.invalidarRecuperacion();
            return false;
        }
        usuario.setContrasenaHash(codificador.encode(solicitud.contrasena()));
        usuario.invalidarRecuperacion();
        return true;
    }
}
