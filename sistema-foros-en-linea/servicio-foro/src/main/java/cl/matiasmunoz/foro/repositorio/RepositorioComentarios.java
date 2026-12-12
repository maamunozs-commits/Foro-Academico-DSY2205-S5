package cl.matiasmunoz.foro.repositorio;

import cl.matiasmunoz.foro.modelo.Comentario;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Collection;

public interface RepositorioComentarios extends JpaRepository<Comentario, Long> {
    interface TotalPorTema {
        Long getTemaId();
        long getTotal();
    }

    @Query("select c.tema.id as temaId, count(c) as total from Comentario c where c.tema.id in :ids and c.oculto = false group by c.tema.id")
    List<TotalPorTema> contarVisibles(Collection<Long> ids);

    long countByTemaIdAndOcultoFalse(Long temaId);

    @Query("select c from Comentario c where c.tema.id = :temaId order by c.fechaCreacion, c.id")
    List<Comentario> listarPorTema(Long temaId);

    @Query("select c from Comentario c where c.tema.id = :temaId and c.oculto = false order by c.fechaCreacion, c.id")
    List<Comentario> listarVisiblesPorTema(Long temaId);

    @org.springframework.data.jpa.repository.Modifying
    @Query("delete from Comentario c where c.tema.id = :temaId")
    void eliminarPorTema(Long temaId);
}
