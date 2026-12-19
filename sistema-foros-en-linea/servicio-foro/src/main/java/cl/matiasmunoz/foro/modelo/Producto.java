package cl.matiasmunoz.foro.modelo;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "productos")
@Getter @Setter
public class Producto {
    @Id private Long id;
    @Column(nullable = false, length = 100) private String nombre;
    @Column(nullable = false, length = 300) private String descripcion;
    @Column(nullable = false) private Integer precio;
}
