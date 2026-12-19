package cl.matiasmunoz.foro.repositorio;

import cl.matiasmunoz.foro.modelo.Pedido;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RepositorioPedidos extends JpaRepository<Pedido, Long> {
    List<Pedido> findByUsuarioIdOrderByIdDesc(Long usuarioId);
}
