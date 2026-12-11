"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type NotificacaoSonora = { id: number; lida: boolean };
type Historico = { limiteInicial: number; vistos: Set<number> };

export function registrarLoteSonoro(historico: Historico, notificacoes: NotificacaoSonora[]) {
  let novaNaoLida = false;
  for (const item of notificacoes) {
    if (item.id <= historico.limiteInicial || historico.vistos.has(item.id)) continue;
    historico.vistos.add(item.id);
    if (!item.lida) novaNaoLida = true;
  }
  return novaNaoLida;
}

export function useSomNotificacoes() {
  const contexto = useRef<AudioContext | null>(null);
  const sessao = useRef<{ chave: string; historico: Historico } | null>(null);
  const ativo = useRef(false);
  const [somAtivo, setSomAtivo] = useState(false);
  const [somDisponivel, setSomDisponivel] = useState(false);

  const configurarSom = useCallback((valor: boolean) => {
    ativo.current = valor;
    setSomAtivo(valor);
  }, []);

  const liberarAudio = useCallback(() => {
    if (!ativo.current || typeof window.AudioContext !== "function") return;
    try {
      const audio = contexto.current ?? new window.AudioContext();
      contexto.current = audio;
      if (audio.state !== "running") void audio.resume().catch(() => {});
    } catch {
      // Alguns navegadores restringem o áudio até uma interação do usuário.
    }
  }, []);

  useEffect(() => {
    function sincronizarPreferencia(evento: StorageEvent) {
      if (evento.key && evento.key === sessao.current?.chave) configurarSom(evento.newValue === "1");
    }
    window.addEventListener("pointerdown", liberarAudio);
    window.addEventListener("keydown", liberarAudio);
    window.addEventListener("storage", sincronizarPreferencia);
    return () => {
      window.removeEventListener("pointerdown", liberarAudio);
      window.removeEventListener("keydown", liberarAudio);
      window.removeEventListener("storage", sincronizarPreferencia);
      const audio = contexto.current;
      contexto.current = null;
      if (audio && audio.state !== "closed") void audio.close().catch(() => {});
    };
  }, [configurarSom, liberarAudio]);

  const receberNotificacoes = useCallback((escopo: string | undefined, notificacoes: NotificacaoSonora[]) => {
    if (!escopo || typeof window.AudioContext !== "function") return;
    const chave = `phanyx:notificacoes:som:${escopo}`;
    if (sessao.current?.chave !== chave) {
      const limiteInicial = notificacoes.reduce((maior, item) => Math.max(maior, item.id), 0);
      sessao.current = { chave, historico: { limiteInicial, vistos: new Set() } };
      let salvo = false;
      try { salvo = window.localStorage.getItem(chave) === "1"; } catch {}
      configurarSom(salvo);
      setSomDisponivel(true);
      return;
    }

    const novaNaoLida = registrarLoteSonoro(sessao.current.historico, notificacoes);
    const audio = contexto.current;
    if (!novaNaoLida || !ativo.current || audio?.state !== "running" ||
        document.visibilityState !== "visible" || !document.hasFocus()) return;

    const inicio = audio.currentTime;
    const tom = audio.createOscillator();
    const volume = audio.createGain();
    tom.frequency.setValueAtTime(660, inicio);
    tom.frequency.setValueAtTime(880, inicio + 0.09);
    volume.gain.setValueAtTime(0.001, inicio);
    volume.gain.exponentialRampToValueAtTime(0.06, inicio + 0.035);
    volume.gain.exponentialRampToValueAtTime(0.001, inicio + 0.23);
    tom.connect(volume);
    volume.connect(audio.destination);
    tom.addEventListener("ended", () => {
      tom.disconnect();
      volume.disconnect();
    }, { once: true });
    tom.start(inicio);
    tom.stop(inicio + 0.24);
  }, [configurarSom]);

  function alternarSom() {
    const chave = sessao.current?.chave;
    if (!chave) return;
    const proximo = !ativo.current;
    configurarSom(proximo);
    try { window.localStorage.setItem(chave, proximo ? "1" : "0"); } catch {}
    if (proximo) liberarAudio();
  }

  return { somAtivo, somDisponivel, alternarSom, receberNotificacoes };
}
