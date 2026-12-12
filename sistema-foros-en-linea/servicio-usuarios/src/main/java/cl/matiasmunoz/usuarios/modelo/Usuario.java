package cl.matiasmunoz.usuarios.modelo;

import jakarta.persistence.*;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "usuarios")
@Getter
@Setter
@NoArgsConstructor
public class Usuario {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String nombre;

    @Column(nullable = false, unique = true, length = 150)
    private String correo;

    @Column(name = "contrasena_hash", nullable = false, length = 100)
    private String contrasenaHash;

    @Column(name = "recuperacion_hash", length = 100)
    private String recuperacionHash;

    @Column(name = "recuperacion_emitida")
    private LocalDateTime recuperacionEmitida;

    @Column(name = "recuperacion_intentos", nullable = false)
    @org.hibernate.annotations.ColumnDefault("0")
    private int recuperacionIntentos;

    public void invalidarRecuperacion() {
        recuperacionHash = null;
        recuperacionIntentos = 0;
    }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "rol_id", nullable = false)
    private Rol rol;

    @Column(name = "fecha_creacion", nullable = false, updatable = false)
    private LocalDateTime fechaCreacion;

    @PrePersist
    void registrarFecha() {
        fechaCreacion = LocalDateTime.now(java.time.Clock.systemUTC());
    }
}
