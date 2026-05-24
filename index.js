import {Client, Collection, Events, GatewayIntentBits, ChannelType, MessageFlags} from 'discord.js';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {GoogleSpreadsheet} from 'google-spreadsheet';
import { JWT } from 'google-auth-library';

dotenv.config();

const serviceAccountAuth = new JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'], 
});

function checkLink(input){
    const sheetsRegex = /https:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/;
    return sheetsRegex.test(input);
}

function findId(link){
    const sheetIdPattern = /\/d\/(.*?)(\/|$)/;
    const match = link.match(sheetIdPattern);

    if(match && match[1]){
        return match[1];
    }
}


const client = new Client({intents: [GatewayIntentBits.Guilds]});


client.once(Events.ClientReady, (readyClient) => {
    console.log(`Organizational Discord Bot activated! Logged In as ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction)=> {
    if (!interaction.isChatInputCommand()) return;
    console.log(interaction);
    const command = interaction.client.commands.get(interaction.commandName);

    if(!command){
        console.error(`No Command Matching ${interaction.commandName} was Found!`);
        return;
    }

    try{
        if(interaction.commandName === 'organize'){
            await interaction.deferReply({
                flags: MessageFlags.Ephemeral
            });
            const link = interaction.options.getString('link');

            const guildId = interaction.guildId;
            const guild = await client.guilds.fetch(guildId);
            const channelsCollections = await guild.channels.fetch();
            const channelList = channelsCollections
                .filter(c => c?.type === ChannelType.GuildText)
                .map(c => c.name);

            if(checkLink(link)){
                const spreadsheetId = findId(link);
                const file = new GoogleSpreadsheet(spreadsheetId, serviceAccountAuth);

                await file.loadInfo();
                command.execute(interaction);        
                for (const currentSheet of Object.values(file.sheetsById)) {

                const rows = await currentSheet.getRows();

                for (const row of rows) {

                    const data = row.toObject();

                    const channelName = data.channel;
                    const message = data.message;

                    if (!channelName || !message) {
                        console.log('Missing channel or message');
                        continue;
                    }

                    const channel = guild.channels.cache.find(
                        c =>
                            c.type === ChannelType.GuildText &&
                            c.name === channelName
                    );

                    if (channel) {
                        await channel.send(message);
                    } else {
                        console.log(`Channel "${channelName}" not found`);
                    }
                }
                    await currentSheet.loadHeaderRow();
                    const headers = currentSheet.headerValues;

                    await currentSheet.clear(); // wipes everything
                    await currentSheet.setHeaderRow(headers); // restore headers              
            }   
                
                await interaction.editReply({
                    content: 'Organization completed!'
                });                
            }else{
                await interaction.followUp({
                    content: 'Error! Invalid link was provided!',
                    flags: MessageFlags.Ephemeral
                });
            }
        }
    }catch (error){
        console.error(error);
        if (interaction.replied || interaction.deferred){
            await interaction.followUp({
                content: 'There was an error while executing this command!',
                flags: MessageFlags.Ephemeral,
            });
        }else{
            await interaction.reply({
                content: 'There was an error while executing this command!',
                flags: MessageFlags.Ephemeral,                
            })
        }
    }

});

client.commands = new Collection();

const foldersPath = path.join(import.meta.dirname, 'commands');
const commandFolder = fs.readdirSync(foldersPath);

for (const folder of commandFolder){
    const commandPath = path.join(foldersPath, folder);
    const commandFile = fs.readdirSync(commandPath).filter((file) => file.endsWith('.js'));
    for (const file of commandFile){
        const filePath = path.join(commandPath, file);
        const fileUrl = pathToFileURL(filePath).href;
        const commandModule = await import(fileUrl);
        const command = commandModule.default;
        
        if ('data' in command && 'execute' in command) {
			client.commands.set(command.data.name, command);
		} else {
			console.log(`[WARNING] The command at ${filePath} is missing a required "data" or "execute" property.`);
		}
    }
}

client.login(process.env.DISCORDTOKEN);
