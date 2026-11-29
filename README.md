# BlockWorld 3D

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai)

**BlockWorld 3D** é um jogo sandbox voxel em primeira pessoa no navegador feito com **TypeScript**, **Three.js** e **Vite**, com modos Sobrevivência e Criativo, ciclo dia/noite com 8 fases da Lua, água realista, 8 mobs texturizados em pixel-art, modo **Ultra Leve** para PCs fracos e **Guia IA de Sobrevivência** alimentado por [pollinations.ai](https://pollinations.ai).

## 🤖 Integração com Pollinations.ai

- **Guia IA & Gerador de Missões no jogo (`H` ou botão no Menu)**: chama `POST https://gen.pollinations.ai/v1/chat/completions` com o modelo padrão `openai/gpt-5.4-nano`, usando o bioma atual, horário, fase da Lua, vida, fome e item equipado do jogador para gerar dicas de sobrevivência, receitas de crafting e missões dinâmicas.
- **Autenticação oficial Pollinations Pay (BYOP)**: utiliza o componente oficial `<polli-connect>` (`@pollinations/ui`), permitindo que cada jogador conecte sua conta Pollinations com um clique sem precisar digitar chaves de API manualmente.

## ✨ Principais Recursos

- **Mundo procedural estilo Minecraft**: biomas, veios de minérios (carvão, ferro, ouro e diamante), Bedrock indestrutível na base (`y = 0`), gravidade de areia e física de natação na água.
- **Sobrevivência & Criativo**: vida, fome, oxigênio debaixo d'água, mineração progressiva, durabilidade de ferramentas (madeira a diamante), Bancada de Trabalho, Fornalha e mão/item animado em primeira pessoa.
- **Ciclo Dia/Noite & Água Realista**: nascer e pôr do sol, céu estrelado, 8 fases da Lua e shader de água com reflexo Fresnel.
- **8 Mobs em Pixel-Art 16×16**: Ovelha, Porco, Vaca e Galinha (dia); Zumbi, Esqueleto, Creeper com explosão e Aranha (noite), com animação de pernas e drops próprios.
- **Otimizado para PCs fracos**: perfil `Ultra Leve (eco)`, cache de bordas de chunks, texturas/geometrias compartilhadas e contador de FPS.

## 🚀 Como Rodar Localmente

```bash
npm install
npm run dev      # Inicia o servidor de desenvolvimento (Vite)
npm test         # Executa os testes automatizados
npm run build    # Verifica TypeScript e gera o build de produção
```

## 📄 Licença

Licenciado sob a [GNU General Public License v2.0](LICENSE).
