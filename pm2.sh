#!/bin/bash
# PM2 Master Management Script
# Controls all services: Client, Server, and Workers
# Usage: ./pm2.sh [command] [service]

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

# Script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# Show usage
show_usage() {
    echo "PM2 Master Management Script"
    echo ""
    echo "Usage: ./pm2.sh [command] [service]"
    echo ""
    echo "Commands:"
    echo "  start     - Start all services or specific service"
    echo "  restart   - Restart all services or specific service (--update-env)"
    echo "  stop      - Stop all services or specific service"
    echo "  status    - Show PM2 status"
    echo "  logs      - Show logs (all or specific service)"
    echo "  logs-tail - Show last 50 lines of logs"
    echo "  save      - Save PM2 process list"
    echo "  delete    - Delete all or specific service"
    echo "  setup     - Setup PM2 auto-start on boot"
    echo ""
    echo "Services:"
    echo "  client    - Frontend (Next.js)"
    echo "  server    - Backend API (Express)"
    echo "  workers   - Python Redis Workers"
    echo "  all       - All services (default)"
    echo ""
    echo "Examples:"
    echo "  ./pm2.sh start           # Start all"
    echo "  ./pm2.sh restart client  # Restart only client"
    echo "  ./pm2.sh logs server     # Show server logs"
    echo "  ./pm2.sh status          # Show status"
}

# Get service name
SERVICE="${2:-all}"

# Start
if [ "$1" == "start" ]; then
    if [ "$SERVICE" == "all" ]; then
        echo -e "${GREEN}Starting all services (client, server, workers)...${NC}"
        pm2 start ecosystem.config.js --env production
    else
        echo -e "${GREEN}Starting $SERVICE...${NC}"
        pm2 start ecosystem.config.js --only "$SERVICE" --env production
    fi
    pm2 save
    echo -e "${GREEN}✓ Started and saved!${NC}"

# Restart
elif [ "$1" == "restart" ]; then
    if [ "$SERVICE" == "all" ]; then
        echo -e "${YELLOW}Restarting all services...${NC}"
        pm2 restart ecosystem.config.js --update-env
    else
        echo -e "${YELLOW}Restarting $SERVICE...${NC}"
        pm2 restart "$SERVICE" --update-env
    fi
    echo -e "${GREEN}✓ Restarted!${NC}"

# Stop
elif [ "$1" == "stop" ]; then
    if [ "$SERVICE" == "all" ]; then
        echo -e "${YELLOW}Stopping all services...${NC}"
        pm2 stop ecosystem.config.js
    else
        echo -e "${YELLOW}Stopping $SERVICE...${NC}"
        pm2 stop "$SERVICE"
    fi
    echo -e "${GREEN}✓ Stopped!${NC}"

# Status
elif [ "$1" == "status" ]; then
    pm2 list
    echo ""
    echo -e "${BLUE}Services:${NC}"
    pm2 jlist | grep -o '"name":"[^"]*"' | sed 's/"name":"//g' | sed 's/"//g' | sort

# Logs (tail -f)
elif [ "$1" == "logs" ]; then
    if [ "$SERVICE" == "all" ]; then
        echo -e "${GREEN}Showing all logs (Ctrl+C to exit)...${NC}"
        pm2 logs
    else
        echo -e "${GREEN}Showing $SERVICE logs (Ctrl+C to exit)...${NC}"
        pm2 logs "$SERVICE"
    fi

# Logs tail (last 50 lines)
elif [ "$1" == "logs-tail" ]; then
    if [ "$SERVICE" == "all" ]; then
        pm2 logs --lines 50 --nostream
    else
        pm2 logs "$SERVICE" --lines 50 --nostream
    fi

# Save
elif [ "$1" == "save" ]; then
    echo -e "${GREEN}Saving PM2 process list...${NC}"
    pm2 save
    echo -e "${GREEN}✓ Saved!${NC}"

# Delete
elif [ "$1" == "delete" ]; then
    if [ "$SERVICE" == "all" ]; then
        echo -e "${RED}Deleting all services...${NC}"
        pm2 delete ecosystem.config.js
    else
        echo -e "${RED}Deleting $SERVICE...${NC}"
        pm2 delete "$SERVICE"
    fi
    echo -e "${YELLOW}✓ Deleted!${NC}"

# Setup auto-start
elif [ "$1" == "setup" ]; then
    echo -e "${GREEN}Setting up PM2 auto-start on boot...${NC}"
    echo ""
    pm2 save
    STARTUP_CMD=$(pm2 startup systemd -u root --hp /root | grep -E "^sudo")
    if [ -n "$STARTUP_CMD" ]; then
        echo -e "${YELLOW}Run this command as root:${NC}"
        echo "$STARTUP_CMD"
    else
        echo -e "${GREEN}✓ PM2 startup already configured!${NC}"
        systemctl status pm2-root.service --no-pager | head -10
    fi

# Invalid
else
    show_usage
    exit 1
fi
