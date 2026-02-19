use serde::{Deserialize, Serialize};
use sysinfo::{System, Disks, Networks};

#[derive(Debug, Serialize, Deserialize)]
pub struct SystemInfo {
    pub cpu_count: usize,
    pub cpu_usage: f32,
    pub total_memory: u64,
    pub used_memory: u64,
    pub available_memory: u64,
    pub memory_usage_percent: f32,
    pub total_disk: u64,
    pub used_disk: u64,
    pub available_disk: u64,
    pub disk_usage_percent: f32,
    pub os_name: String,
    pub os_version: String,
    pub hostname: String,
    pub uptime: u64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AppMetrics {
    pub uptime_seconds: u64,
    pub total_agents: usize,
    pub running_agents: usize,
    pub total_collections: usize,
    pub total_documents: usize,
}

static APP_START_TIME: std::sync::OnceLock<std::time::Instant> = std::sync::OnceLock::new();

pub fn init_metrics() {
    APP_START_TIME.get_or_init(std::time::Instant::now);
}

#[tauri::command]
pub async fn get_system_info() -> Result<SystemInfo, String> {
    let mut sys = System::new_all();
    sys.refresh_all();

    let cpu_count = sys.cpus().len();
    let cpu_usage = sys.global_cpu_usage();

    let total_memory = sys.total_memory();
    let used_memory = sys.used_memory();
    let available_memory = sys.available_memory();
    let memory_usage_percent = if total_memory > 0 {
        (used_memory as f32 / total_memory as f32) * 100.0
    } else {
        0.0
    };

    let disks = Disks::new_with_refreshed_list();
    let (total_disk, available_disk) = disks.iter().fold((0u64, 0u64), |(total, avail), d| {
        (total + d.total_space(), avail + d.available_space())
    });
    let used_disk = total_disk.saturating_sub(available_disk);
    let disk_usage_percent = if total_disk > 0 {
        (used_disk as f32 / total_disk as f32) * 100.0
    } else {
        0.0
    };

    Ok(SystemInfo {
        cpu_count,
        cpu_usage,
        total_memory,
        used_memory,
        available_memory,
        memory_usage_percent,
        total_disk,
        used_disk,
        available_disk,
        disk_usage_percent,
        os_name: System::name().unwrap_or_else(|| "Unknown".to_string()),
        os_version: System::os_version().unwrap_or_else(|| "Unknown".to_string()),
        hostname: System::host_name().unwrap_or_else(|| "Unknown".to_string()),
        uptime: System::uptime(),
    })
}

#[tauri::command]
pub async fn get_app_metrics(
    state: tauri::State<'_, crate::state::AppState>,
) -> Result<AppMetrics, String> {
    let uptime_seconds = APP_START_TIME
        .get()
        .map(|t| t.elapsed().as_secs())
        .unwrap_or(0);

    let agent_manager = state.agent_manager.read().await;
    let agents = agent_manager.list_agents();
    let total_agents = agents.len();
    let running_agents = agents
        .iter()
        .filter(|a| matches!(a.status, lfip_core::types::AgentStatus::Running))
        .count();

    let vector_db = state.vector_db.read().await;
    let collections = vector_db.list_collections().await;
    let total_collections = collections.len();
    let total_documents: usize = collections.iter().map(|c| c.document_count).sum();

    Ok(AppMetrics {
        uptime_seconds,
        total_agents,
        running_agents,
        total_collections,
        total_documents,
    })
}
