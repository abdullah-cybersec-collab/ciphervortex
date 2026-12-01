// samples.ts - the invented sample files that are preloaded into the simulator.

export const SAMPLE_EVENTS = `10:02:15,win10-pc,sysmon,1,student,powershell.exe -enc VwBy...
10:03:00,ubuntu-srv,auditd,4738,root,usermod -aG sudo backup
10:04:10,win10-pc,sysmon,3,student,chrome.exe connect 142.250.0.1:443
10:05:30,win10-pc,system,7045,student,service WinUpdateSvc installed
10:06:10,win10-pc,security,4720,student,user support$ created
10:07:00,hr-laptop,sysmon,1,ali,excel.exe opened payroll.xlsx
10:08:45,win10-pc,security,1102,student,audit log cleared
10:09:30,ubuntu-srv,auditd,2,root,apt update
11:30:00,hr-laptop,security,4698,it-admin,task BackupJob created
12:15:20,hr-laptop,security,4698,ali,task Updater created
12:30:00,ubuntu-srv,auditd,2,root,cron.daily ran
13:00:00,win10-pc,sysmon,3,student,firefox.exe connect 93.184.216.34:443
`;

// Same 12 good events plus 4 broken lines (3, 6, 9, 13):
// missing field, time 25:99:99, event_id "abc", blank host.
export const SAMPLE_EVENTS_BAD = `10:02:15,win10-pc,sysmon,1,student,powershell.exe -enc VwBy...
10:03:00,ubuntu-srv,auditd,4738,root,usermod -aG sudo backup
10:03:30,win10-pc,sysmon,1,student
10:04:10,win10-pc,sysmon,3,student,chrome.exe connect 142.250.0.1:443
10:05:30,win10-pc,system,7045,student,service WinUpdateSvc installed
25:99:99,win10-pc,security,4624,student,logon recorded
10:06:10,win10-pc,security,4720,student,user support$ created
10:07:00,hr-laptop,sysmon,1,ali,excel.exe opened payroll.xlsx
10:08:00,hr-laptop,security,abc,ali,unknown event
10:08:45,win10-pc,security,1102,student,audit log cleared
10:09:30,ubuntu-srv,auditd,2,root,apt update
11:30:00,hr-laptop,security,4698,it-admin,task BackupJob created
11:45:00,,sysmon,1,guest,cmd.exe /c whoami
12:15:20,hr-laptop,security,4698,ali,task Updater created
12:30:00,ubuntu-srv,auditd,2,root,cron.daily ran
13:00:00,win10-pc,sysmon,3,student,firefox.exe connect 93.184.216.34:443
`;

export const SAMPLE_RULES = `100200,HIGH,T1059.001,Execution,1,-enc,Encoded PowerShell command
100201,HIGH,T1136.001,Persistence,4720,-,Local account created
100202,MEDIUM,T1053.005,Persistence,4698,-,Scheduled task created
100203,HIGH,T1543.003,Persistence,7045,-,New service installed
100205,HIGH,T1070.001,Defense Evasion,1102,-,Event log cleared
100300,CRITICAL,T1098,Persistence,4738,-,Account manipulation
`;

export const SAMPLE_WHITELIST = `it-admin,100202
`;
