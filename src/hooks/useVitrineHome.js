'use client';

import { useEffect, useState } from 'react';

import { buscarTamanhosMarmitasParaMontagem } from '@/services/tamanhosMarmitasService.js';
import { buscarMarmitasEspeciaisPublicas } from '@/services/marmitasEspeciaisService.js';

/**
 * Vitrine pública: reaproveita os endpoints da tela de pedidos, sem carregar
 * alimentos individuais nem apresentar itens inativos ou preços fictícios.
 */
export function useVitrineHome() {
  const [vitrine, setVitrine] = useState({
    tamanhos: [],
    especiais: [],
    carregando: true,
    erro: false
  });

  useEffect(() => {
    let ativo = true;

    Promise.allSettled([
      buscarTamanhosMarmitasParaMontagem(),
      buscarMarmitasEspeciaisPublicas()
    ]).then(([resultadoTamanhos, resultadoEspeciais]) => {
      if (!ativo) return;

      setVitrine({
        tamanhos: resultadoTamanhos.status === 'fulfilled' && Array.isArray(resultadoTamanhos.value)
          ? resultadoTamanhos.value
          : [],
        especiais: resultadoEspeciais.status === 'fulfilled' && Array.isArray(resultadoEspeciais.value)
          ? resultadoEspeciais.value
          : [],
        carregando: false,
        erro: resultadoTamanhos.status === 'rejected' || resultadoEspeciais.status === 'rejected'
      });
    });

    return () => { ativo = false; };
  }, []);

  return vitrine;
}
