#pragma once
#include <string>
#include <vector>
constexpr int CHAIN_MIN_TACTICS = 3;
constexpr int EVENT_FIELDS = 6;
constexpr int INVESTIGATE_SCORE = 10;
constexpr int ISOLATE_SCORE = 15;
constexpr int LEVEL_COUNT = 4;
const std::vector<std::string> LEVEL_NAMES = {"LOW","MEDIUM","HIGH","CRITICAL"};
constexpr int MAX_ALERTS = 1000;
constexpr int MAX_EVENTS = 500;
constexpr int MAX_HOSTS = 10;
constexpr int MAX_RULES = 100;
constexpr int MAX_WHITELIST = 100;
constexpr int MENU_MAX = 10;
constexpr int MENU_MIN = 1;
const std::string NO_KEYWORD = "-";
const std::vector<int> RISK_POINTS = {1,3,5,10};
constexpr int RULE_FIELDS = 7;
const std::string SAFE_MESSAGE = "[safe] index out of range prevented";
const std::vector<std::string> TACTICS = {"Reconnaissance","Resource Development","Initial Access","Execution","Persistence","Privilege Escalation","Defense Evasion","Credential Access","Discovery","Lateral Movement","Collection","Command and Control","Exfiltration","Impact"};
constexpr int TACTIC_COUNT = 14;
constexpr int WHITELIST_FIELDS = 2;
