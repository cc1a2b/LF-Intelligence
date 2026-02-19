// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod state;

use state::AppState;

fn main() {
    tracing_subscriber::fmt::init();

    commands::system::init_metrics();

    tauri::Builder::default()
        .manage(AppState::new())
        .invoke_handler(tauri::generate_handler![
            // Agent commands
            commands::agent::create_agent,
            commands::agent::list_agents,
            commands::agent::start_agent,
            commands::agent::stop_agent,
            commands::agent::query_agent,
            commands::agent::delete_agent,
            // Model commands
            commands::model::list_models,
            commands::model::load_model,
            commands::model::unload_model,
            commands::model::generate_text,
            commands::model::generate_embedding,
            // Data commands
            commands::data::ingest_file,
            commands::data::search_documents,
            commands::data::create_collection,
            commands::data::list_collections,
            commands::data::delete_collection,
            // Filesystem commands
            commands::filesystem::path_exists,
            commands::filesystem::read_file,
            commands::filesystem::write_file,
            commands::filesystem::delete_file,
            commands::filesystem::list_files,
            commands::filesystem::get_file_metadata,
            commands::filesystem::create_directory,
            // System commands
            commands::system::get_system_info,
            commands::system::get_app_metrics,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
