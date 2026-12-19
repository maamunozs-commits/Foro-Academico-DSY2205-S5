package cl.matiasmunoz.foro.repositorio;

import cl.matiasmunoz.foro.modelo.Producto;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RepositorioProductos extends JpaRepository<Producto, Long> {}
