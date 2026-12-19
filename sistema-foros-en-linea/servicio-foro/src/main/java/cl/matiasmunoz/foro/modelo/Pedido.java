package cl.matiasmunoz.foro.modelo;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

@Entity
@Table(name = "pedidos")
@Getter @Setter
public class Pedido {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "usuario_id", nullable = false) private Long usuarioId;
    @Column(name = "producto_id", nullable = false) private Long productoId;
    @Column(name = "producto_nombre", nullable = false, length = 100) private String productoNombre;
    @Column(nullable = false) private Integer cantidad;
    @Column(nullable = false) private Integer total;
    @Column(nullable = false, length = 20) private String estado;
    @Column(nullable = false) private LocalDateTime fecha;
}
