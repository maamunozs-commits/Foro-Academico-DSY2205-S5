package cl.matiasmunoz.foro.dto;

import jakarta.validation.constraints.*;

public final class DatosTienda {
    private DatosTienda() {}
    public record Compra(@NotNull @Positive Long productoId,
                         @NotNull @Min(1) @Max(20) Integer cantidad) {}
}
