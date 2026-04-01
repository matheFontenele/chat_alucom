const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        handleSIGINT: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

// --- CONFIGURAÇÃO DE DESTINOS ---
const NUMERO_CEARA = '558588146081@c.us'; // SAC Estadual
const NUMERO_INTERESTADUAL = '558594358893@c.us'; // SAC Interestadual

const atendimento = {};

client.on('qr', (qr) => {
    qrcode.generate(qr, {small: true});
    console.log('--- LEIA O QR CODE ---');
});

client.on('ready', () => {
    console.log('✅ Bot Alucom Multi-Região Online!');
});

client.on('message', async (msg) => {
    const chat = await msg.getChat();
    const userId = msg.from;
    const texto = msg.body.toLowerCase().trim();

    if (chat.isGroup) return;

    if (texto === 'cancelar' || texto === 'sair') {
        delete atendimento[userId];
        msg.reply('Atendimento encerrado.');
        return;
    }

    // --- FLUXO DE ATENDIMENTO ---
    if (!atendimento[userId]) {
        atendimento[userId] = { passo: 1 };
        msg.reply('Olá! Bem-vindo ao suporte técnico da *Alucom*.\n\nPara abrir um chamado, por favor informe o **Número de Patrimônio** do equipamento:');
    } 
    
    else if (atendimento[userId].passo === 1) {
        atendimento[userId].patrimonio = msg.body;
        atendimento[userId].passo = 2;
        msg.reply('Informe a **Região (Estado)** do equipamento:');
    } 
    
    else if (atendimento[userId].passo === 2) {
        atendimento[userId].regiao = msg.body;
        atendimento[userId].passo = 3;
        msg.reply('Qual o **Órgão (Cliente)** solicitante?');
    } 
    
    else if (atendimento[userId].passo === 3) {
        atendimento[userId].orgao = msg.body;
        atendimento[userId].passo = 4;
        msg.reply('Descreva o **Problema Apresentado**:\n_(Caso seja solicitação de toner, escreva "Toner")_');
    } 
    
    else if (atendimento[userId].passo === 4) {
        atendimento[userId].problema = msg.body;
        
        // Verificação se o problema envolve Toner
        const tonner = ['toner', 'tonner', 'Toner', 'Tonner']
        if (texto.includes(tonner)) {
            atendimento[userId].passo = 5;
            msg.reply('Você possui **toner reserva** no local? (Sim/Não)');
        } else {
            atendimento[userId].tonerReserva = 'N/A';
            atendimento[userId].passo = 6; // Pula para endereço
            msg.reply('Por favor, informe o **Endereço Completo** do local:');
        }
    }

    else if (atendimento[userId].passo === 5) {
        atendimento[userId].tonerReserva = msg.body;
        atendimento[userId].passo = 6;
        msg.reply('Por favor, informe o **Endereço Completo** do local:');
    }

    else if (atendimento[userId].passo === 6) {
        atendimento[userId].endereco = msg.body;
        
        // --- LÓGICA DE FINALIZAÇÃO E DIRECIONAMENTO ---
        const protocolo = Math.floor(Math.random() * 900000) + 100000;
        const regiaoInformada = atendimento[userId].regiao.toLowerCase();
        
        // Verifica se é Ceará
        const regioesCE = ['ceara', 'ce', 'ceará', 'Ceara', 'Ceará'];
        const isCeara = regioesCE.some(r => regiaoInformada.includes(r));

        // Define quem recebe o quê
        const destinoTecnico = isCeara ? NUMERO_CEARA : NUMERO_INTERESTADUAL;
        const contatoSuporte = isCeara ? '+55 85 9435-8893' : '+55 85 9999-9999'; // Ajuste o segundo número

        // 1. Resumo para o Cliente
        const resumoCliente = `✅ *CHAMADO REGISTRADO!* \n\n` +
                              `🆔 *ID do Chamado:* #${protocolo}\n` +
                              `📍 *Região:* ${atendimento[userId].regiao}\n\n` +
                              `Seu chamado foi encaminhado para o setor responsável.\n\n` +
                              `Em caso de dúvidas, você poderá falar diretamente com nossa equipe pelo número: *${contatoSuporte}*`;

        // 2. Resumo para o Técnico
        const resumoTecnico = `⚠️ *NOVO CHAMADO REGISTRADO (#${protocolo})* ⚠️\n\n` +
                              `👤 *Solicitante:* ${userId.split('@')[0]}\n` +
                              `🏢 *Órgão:* ${atendimento[userId].orgao}\n` +
                              `📍 *Região:* ${atendimento[userId].regiao}\n` +
                              `🔢 *Patrimônio:* ${atendimento[userId].patrimonio}\n` +
                              `🔧 *Problema:* ${atendimento[userId].problema}\n` +
                              `📦 *Toner Reserva:* ${atendimento[userId].tonerReserva}\n` +
                              `🏠 *Endereço:* ${atendimento[userId].endereco}`;

        await client.sendMessage(userId, resumoCliente);
        
        try {
            await client.sendMessage(destinoTecnico, resumoTecnico);
            console.log(`Relatório #${protocolo} enviado para ${destinoTecnico}`);
        } catch (e) {
            console.log('Erro ao encaminhar para técnico:', e);
        }

        delete atendimento[userId];
    }
});

client.initialize();