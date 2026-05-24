import { SlashCommandBuilder } from "discord.js";

export default {
    data: new SlashCommandBuilder()
        .setName('organize')
        .setDescription("Organizes tasks to different Text Channels")
        .addStringOption((option) => option.setName('link').setRequired(true)),
    async execute(interaction){
        await interaction.reply({content: "Organization started!", ephemeral: true}); //to be fixed
    }
}