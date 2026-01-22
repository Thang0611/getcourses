#!/bin/bash

###############################################################################
# Build Verification Script
# 
# Runs production build for the React/Next.js app to verify:
# - No TypeScript errors
# - No missing dependencies
# - Build completes successfully
#
# Usage: ./build-check.sh
###############################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project paths
PROJECT_ROOT="/root/project"
CLIENT_DIR="$PROJECT_ROOT/clone-app"

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[⚠]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

# Main execution
main() {
    echo "=========================================="
    echo "  Build Verification Script"
    echo "=========================================="
    echo ""
    
    # Check if client directory exists
    if [ ! -d "$CLIENT_DIR" ]; then
        print_error "Client directory not found: $CLIENT_DIR"
        exit 1
    fi
    
    cd "$CLIENT_DIR"
    
    # Check if package.json exists
    if [ ! -f "package.json" ]; then
        print_error "package.json not found in $CLIENT_DIR"
        exit 1
    fi
    
    # Check if node_modules exists
    if [ ! -d "node_modules" ]; then
        print_warning "node_modules not found. Installing dependencies..."
        npm install
        print_success "Dependencies installed"
    fi
    
    # Check TypeScript compilation
    print_status "Checking TypeScript compilation..."
    if npm run build 2>&1 | tee /tmp/build-output.log; then
        print_success "TypeScript compilation passed"
    else
        print_error "TypeScript compilation failed"
        echo ""
        print_status "Last 50 lines of build output:"
        tail -n 50 /tmp/build-output.log
        exit 1
    fi
    
    # Check for build artifacts
    if [ -d ".next" ]; then
        print_success "Build artifacts created successfully"
        
        # Get build size
        BUILD_SIZE=$(du -sh .next 2>/dev/null | cut -f1)
        print_status "Build size: $BUILD_SIZE"
    else
        print_error "Build artifacts not found"
        exit 1
    fi
    
    # Summary
    echo ""
    echo "=========================================="
    print_success "Build Verification Complete!"
    echo "=========================================="
    echo ""
    print_status "Build output directory: $CLIENT_DIR/.next"
    print_status "To start production server:"
    echo "  cd $CLIENT_DIR"
    echo "  npm run start"
    echo ""
}

# Run main function
main
