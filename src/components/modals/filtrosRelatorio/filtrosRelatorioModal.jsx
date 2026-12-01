'use client';
import React, { useState } from 'react';
import styles from './filtrosRelatorioModal.module.css';

export default function ModalFiltrosRelatorio({ relatorio, acao, onClose, onConfirm, loading }) {
    const [filtrosSelecionados, setFiltrosSelecionados] = useState(() => {
        // Pré-seleciona o mês atual somente nos relatórios novos,
        // que exigem período. Preserva o comportamento dos legados.
        if (!relatorio.filtros_config?.some((filtro) => filtro.tipo === 'date' && filtro.obrigatorio)) {
            return {};
        }
        const hoje = new Date();
        const dataLocal = (data) => [
            data.getFullYear(),
            String(data.getMonth() + 1).padStart(2, '0'),
            String(data.getDate()).padStart(2, '0')
        ].join('-');
        return {
            data_inicio: dataLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 1)),
            data_fim: dataLocal(hoje)
        };
    });

    // Transforma "pdf" em "PDF", "excel" em "Excel", etc para os textos
    const acaoLabel = acao === 'pdf' ? 'PDF' : acao === 'excel' ? 'Excel' : 'Impressão';

    const handleMudanca = (nome, valor) => {
        setFiltrosSelecionados(prev => ({ ...prev, [nome]: valor }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        const filtros = { ...filtrosSelecionados };
        relatorio.filtros_config?.forEach((filtro) => {
            if (filtro.tipo === 'select' && !filtros[filtro.nome] && filtro.opcoes?.includes('todos')) {
                filtros[filtro.nome] = 'todos';
            }
        });
        onConfirm(filtros);
    };

    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                <h2 className={styles.titulo}>Filtros: {relatorio.nome}</h2>
                <p className={styles.subtitulo}>
                    {relatorio.descricao || 'Preencha os filtros para gerar o documento.'}
                    {' '}({acaoLabel})
                </p>

                <form onSubmit={handleSubmit} className={styles.form}>
                    {relatorio.filtros_config?.map((filtro, idx) => (
                        <div key={idx} className={styles.inputGroup}>
                            <label className={styles.label}>{filtro.label}</label>
                            
                            {filtro.tipo === 'select' ? (
                                <select 
                                    className={styles.input}
                                    onChange={(e) => handleMudanca(filtro.nome, e.target.value)}
                                    value={filtrosSelecionados[filtro.nome] || (filtro.opcoes?.includes('todos') ? 'todos' : '')}
                                    required={Boolean(filtro.obrigatorio) || !filtro.opcoes?.includes('todos')}
                                >
                                    <option value="" disabled>Selecione...</option>
                                    {filtro.opcoes.map(op => (
                                        <option key={op} value={op}>{op}</option>
                                    ))}
                                </select>
                            ) : (
                                <input 
                                    className={styles.input}
                                    type={filtro.tipo} 
                                    onChange={(e) => handleMudanca(filtro.nome, e.target.value)}
                                    value={filtrosSelecionados[filtro.nome] || ''}
                                    required={Boolean(filtro.obrigatorio)}
                                />
                            )}
                        </div>
                    ))}

                    <div className={styles.footer}>
                        <button type="button" onClick={onClose} className={styles.btnCancelar} disabled={loading}>
                            Cancelar
                        </button>
                        <button type="submit" className={styles.btnConfirmar} disabled={loading}>
                            {loading ? 'Processando...' : `Gerar ${acaoLabel}`}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}