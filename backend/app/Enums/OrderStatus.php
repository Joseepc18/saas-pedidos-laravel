<?php

namespace App\Enums;

enum OrderStatus: string
{
    case Pendiente = 'pendiente';
    case Pagado = 'pagado';
    case Procesando = 'procesando';
    case Enviado = 'enviado';
    case Cancelado = 'cancelado';

    /**
     * @return array<int, self>
     */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::Pendiente => [self::Pagado, self::Cancelado],
            self::Pagado => [self::Procesando, self::Cancelado],
            self::Procesando => [self::Enviado, self::Cancelado],
            self::Enviado, self::Cancelado => [],
        };
    }

    public function canTransitionTo(self $next): bool
    {
        return in_array($next, $this->allowedTransitions(), true);
    }

    /**
     * @return array<int, string>
     */
    public function allowedTransitionValues(): array
    {
        return array_map(
            static fn (self $status) => $status->value,
            $this->allowedTransitions(),
        );
    }

    /**
     * @return array<int, string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
