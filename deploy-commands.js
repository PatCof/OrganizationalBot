import {REST, Routes} from 'discord.js';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { pathToFileURL } from 'node:url';

dotenv.config();
const commands = [];

const folderPath = path.join(import.meta.dirname, 'commands');
const commandFolder = fs.readdirSync(folderPath);

for (const folder of commandFolder){
    const commandPath = path.join(folderPath, folder);
    const commandFiles = fs.readdirSync(commandPath).filter((file)=> file.endsWith('.js'));

    for (const file of commandFiles){
        const filePath = path.join(commandPath, file);
        const fileUrl = pathToFileURL(filePath).href;
        const commandModule  = await import(fileUrl);
        const command = commandModule.default;
        console.log(command.data);
        console.log(command.execute);
        if('data' in command && 'execute' in command){
            commands.push(command.data.toJSON());
        }else{
            console.log(`[WARNING] The command at ${filePath} is missing required "data" or "execute" property.`)
        }
    }
};


const rest = new REST().setToken(process.env.DISCORD_TOKEN);

(async ()=>{
    try {
		console.log(`Started refreshing ${commands.length} application (/) commands.`);
        const data = await rest.put(Routes.applicationCommands(process.env.clientId), { body: commands });

    }catch(error){
        console.error(error);
    }
})();