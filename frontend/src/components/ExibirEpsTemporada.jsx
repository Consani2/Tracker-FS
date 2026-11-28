import { useEffect, useState } from "react";
import { carregarDetalhesSeason } from "../services/apiService.js";
import {
    adicionarSerie,
    listarSerieUser,
    marcarEpAssistidoAPI,
    obterEpsAssistidosAPI, removerEpAssistidoAPI,
} from "../services/userService.js";

function serieEstaNaLista(lista, idSerie) {
    if (!Array.isArray(lista) || !idSerie) return false;

    return lista.some(
        (serie) => Number(serie.series_id ?? serie.id) === Number(idSerie)
    );
}

function ExibirEpsTemporada(props) {
    const serie = props.serie ?? {};
    const serieId = props.serieId ?? serie.id ?? null;
    const listaUser = Array.isArray(props.listaUser) ? props.listaUser : [];

    const [temporadaSelecionada, setTemporadaSelecionada] = useState(1);
    const [dadosTemporada, setDadosTemporada] = useState(null);
    const [epsAssistidos, setEpAssistido] = useState([]);
    const [serieNaLista, setSerieNaLista] = useState(false);
    const todosEpAssistidos = dadosTemporada?.episodes?.every(ep =>
        epsAssistidos.some(item =>
            item.season_number === dadosTemporada?.season_number &&
            item.episode_number === ep.season_number
        )
    )

    console.log("todosEpsAssistidos: ", todosEpAssistidos)

    useEffect(() => {
        setSerieNaLista(serieEstaNaLista(listaUser, serieId));
    }, [listaUser, serieId]);

    useEffect(() => {
        if (!serieId) return;

        let ativo = true;

        async function carregarDados() {
            const response = await carregarDetalhesSeason(serieId, temporadaSelecionada);
            const dados = await response.json();

            if (ativo) {
                setDadosTemporada(dados);
            }
        }

        carregarDados();

        return () => {
            ativo = false;
        };
    }, [serieId, temporadaSelecionada]);

    useEffect(() => {
        if (!serieId) return;

        let ativo = true;

        async function carregarEpAssistidos() {
            const dados = await obterEpsAssistidosAPI(serieId);

            if (ativo) {
                setEpAssistido(Array.isArray(dados) ? dados : []);
            }
        }

        carregarEpAssistidos();

        return () => {
            ativo = false;
        };
    }, [serieId]);

    async function adicionarSerieListaUser() {
        if (!serie?.id) return;

        const dados_serie = {
            serie,
            eps_por_temporada: (serie.seasons ?? []).map((temporada) => ({
                temporada: temporada.season_number,
                total_episodios: temporada.episode_count,
            })),
            episodios_assistidos: [],
        };

        await adicionarSerie(dados_serie);
        const dados = await listarSerieUser();
        const series = dados?.series ?? [];

        setSerieNaLista(true);

        if (typeof props.onListaAtualizada === "function") {
            props.onListaAtualizada(series);
        }
    }

    async function marcarTodosEpsAssistidos() {
        try {
            if (!serieNaLista) {
                await adicionarSerieListaUser();
            }

            for (var i = 0; i < dadosTemporada?.episodes?.length; i++){
                if (!epsAssistidos.some(item => dadosTemporada?.episodes[i]?.episode_number === item.episode_number &&
                    dadosTemporada[i]?.season_number === item.season_number
                )){
                    await marcarEpAssistido(dadosTemporada?.season_number, dadosTemporada?.episodes[i]?.episode_number)
                }
            }

        } catch (error){
            console.log("Erro ao marcar todos eps da temporada: ", error.message)
        }
    }

    async function desmarcarTodosEpsAssistidos(){
        try{
            const epsTemporada = epsAssistidos.filter(item =>
                item.season_number === dadosTemporada.season_number
            )
            for (var i = 0; i < epsTemporada.length;i++){
                console.log(epsAssistidos[i].episode_number)
                await desmarcarEpisodio(epsTemporada[i].season_number, epsTemporada[i].episode_number)
            }
        } catch (err) {
            console.log("Erro ao desmarcar todos eps da temporada: ", err)
        }
        //console.log("Tamanho ep_assistidos: ", epsAssistidos.length )
    }

    async function removerSerieDaLista() {
        if (!serieId || typeof props.removerDaLista !== "function") {
            return;
        }

        await props.removerDaLista(serieId);
        setSerieNaLista(false);
    }

    async function marcarEpAssistido(temporada, ep) {

        if (!serieId) return;

        try {
            if (!serieNaLista) {
                console.log("Adicionando série à lista...");

                await adicionarSerieListaUser();

                console.log("Série adicionada.");
            }


            console.log("Marcando episódio...", {
                serieId,
                temporada,
                ep
            });

            await marcarEpAssistidoAPI(serieId, temporada, ep);
            console.log("Pedido de marcação concluído.");


            setEpAssistido((atuais) => {
                const jaExiste = atuais.some(
                    (item) =>
                        Number(item.season_number) === temporada &&
                        Number(item.episode_number) === ep
                );

                if (jaExiste) return atuais;

                return [
                    ...atuais,
                    {
                        season_number: temporada,
                        episode_number: ep,
                    },
                ];
            });

        } catch (err) {
            console.log("Erro ao marcar o episódio", err);
        }
    }

    async function desmarcarEpisodio(seasonNumber, episodeNumber) {
        //console.log("Função desmarcar ep chamada");
        //console.log("Season number: ", seasonNumber)
        //console.log("episode number: ", episodeNumber)
        try {
            await removerEpAssistidoAPI(serieId, seasonNumber, episodeNumber);

            setEpAssistido(prev =>
                prev.filter(ep =>
                    !(ep.season_number === seasonNumber &&
                        ep.episode_number === episodeNumber)
                )
            );
        } catch (error) {
            console.error("Erro ao desmarcar episódio:", error);
        }
    }

    if (!serie?.name) {
        return null;
    }

    return (
        <div>
            <section>
                Nome: {serie.name}
                <br />
                Episódios: {serie.number_of_episodes}
                <br />
                Temporadas: {serie.number_of_seasons}
                <br />

                {serieNaLista ? (
                    <button onClick={removerSerieDaLista}>
                        Remover Série da Lista
                    </button>
                ) : (
                    <button onClick={adicionarSerieListaUser}>
                        Adicionar à Lista
                    </button>
                )}
            </section>

            <br />

            <label>Selecione a temporada: </label>
            <select
                value={temporadaSelecionada}
                onChange={(event) => setTemporadaSelecionada(Number(event.target.value))}
            >
                {Array.from({ length: serie.number_of_seasons ?? 0 }, (_, i) => (
                    <option key={i} value={i + 1}>
                        Temporada {i + 1}
                    </option>
                ))}
            </select>

            <br></br>
                {!todosEpAssistidos ?
                    (
                        <button onClick={marcarTodosEpsAssistidos}>Marcar Temporada como Assistida</button>
                    ) : (
                        <button onClick={desmarcarTodosEpsAssistidos}>Desmarcar Temporada como Assistida</button>
                    )

                }




            <h4>Número de episódios: {dadosTemporada?.episodes?.length ?? 0}</h4>

            <div>
                {dadosTemporada?.episodes?.map((episodio, i) => (
                    <div key={episodio.id ?? `${temporadaSelecionada}-${episodio.episode_number}`}>
                        <input
                            type="checkbox"
                            checked={epsAssistidos.some(
                                (item) =>
                                    item.season_number === temporadaSelecionada &&
                                    item.episode_number === episodio.episode_number
                            )}
                            onChange={(event) => {
                                if (event.target.checked){
                                    marcarEpAssistido(
                                        temporadaSelecionada,
                                        episodio.episode_number,
                                    );
                                } else {
                                    desmarcarEpisodio(
                                        temporadaSelecionada,
                                        episodio.episode_number,
                                    )
                                }
                            }
                        }
                        />

                        <span>
                            Episódio {i + 1}: {episodio.name}
                        </span>

                        <br />
                        <br />
                    </div>
                ))}
            </div>
        </div>
    );
}

export default ExibirEpsTemporada;